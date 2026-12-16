import {
  Box,
  Button,
  Flex,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Text,
  Textarea,
  useToast,
} from '@chakra-ui/react';
import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { AiFillStar } from 'react-icons/ai';
import { createReview } from '../../utils/apis';

const BRAND = '#584BAC';
const LABELS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

function RateOrderModal({ isOpen, onClose, order, onRated }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const toast = useToast();

  // Start blank every time: the modal stays mounted between orders, so
  // without this the previous order's stars and comment were still showing.
  useEffect(() => {
    if (isOpen) {
      setRating(0);
      setHover(0);
      setComment('');
    }
  }, [isOpen, order?._id]);

  const shown = hover || rating;

  const submit = async () => {
    if (rating < 1) {
      toast({
        position: 'top',
        title: 'Pick a rating first',
        status: 'error',
        duration: 2000,
      });
      return;
    }
    setSubmitting(true);
    try {
      await createReview({ orderId: order._id, rating, comment });
      toast({
        position: 'top',
        title: 'Thanks for your review!',
        status: 'success',
        duration: 2000,
      });
      if (onRated) onRated(order._id);
      onClose();
    } catch (err) {
      // The orders list cannot know which orders were reviewed in an earlier
      // session, so a 409 is how we learn it: stop offering Rate for it.
      if (err.response?.status === 409) {
        if (onRated) onRated(order._id);
        onClose();
      }
      toast({
        position: 'top',
        title: 'Could not submit review',
        description: err.response?.data?.message || '',
        status: 'error',
        duration: 2500,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} isCentered size="md">
      <ModalOverlay />
      <ModalContent mx={{ base: 3, md: 0 }}>
        <ModalHeader>
          Rate your order
          <Text fontSize="sm" fontWeight={400} color="gray.500">
            How was {order?.launderer?.username || 'the launderer'}?
          </Text>
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          <Flex direction="column" align="center" mb="1.25rem">
            <Flex gap={1} onMouseLeave={() => setHover(0)}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Box
                  key={star}
                  as="button"
                  type="button"
                  aria-label={`${star} star${star === 1 ? '' : 's'}`}
                  aria-pressed={rating === star}
                  p="0.15rem"
                  borderRadius="0.6rem"
                  _focusVisible={{ boxShadow: `0 0 0 3px ${BRAND}55` }}
                  onMouseEnter={() => setHover(star)}
                  onClick={() => setRating(star)}
                >
                  <AiFillStar
                    size={40}
                    color={shown >= star ? '#584BAC' : '#E2E2E2'}
                  />
                </Box>
              ))}
            </Flex>
            <Text
              mt="0.4rem"
              h="1.4rem"
              fontWeight={600}
              color={shown ? BRAND : 'gray.400'}
            >
              {LABELS[shown] || 'Tap a star'}
            </Text>
          </Flex>
          <Text mb="0.4rem" fontSize="sm" fontWeight={500} color="gray.600">
            Add a comment{' '}
            <Text as="span" color="gray.400">
              (optional)
            </Text>
          </Text>
          <Textarea
            value={comment}
            maxLength={500}
            rows={4}
            focusBorderColor={BRAND}
            placeholder="How was the service?"
            onChange={(e) => setComment(e.target.value)}
          />
          <Text fontSize="xs" color="gray.400" textAlign="right" mt="0.25rem">
            {comment.length}/500
          </Text>
        </ModalBody>
        <ModalFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            bg="#584BAC"
            color="white"
            _hover={{ bg: '#473A93' }}
            isLoading={submitting}
            isDisabled={rating < 1}
            onClick={submit}
          >
            Submit review
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

RateOrderModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  order: PropTypes.shape({
    _id: PropTypes.string,
    // Populated from the server, not a bare name.
    launderer: PropTypes.shape({ username: PropTypes.string }),
  }),
  onRated: PropTypes.func,
};

RateOrderModal.defaultProps = {
  order: null,
  onRated: null,
};

export default RateOrderModal;
