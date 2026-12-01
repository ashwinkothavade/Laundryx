import {
  Alert,
  AlertIcon,
  Box,
  Button,
  Center,
  Flex,
  HStack,
  Select,
  Spinner,
  Stack,
  Text,
  Textarea,
  useToast,
} from '@chakra-ui/react';
import React, { useCallback, useEffect, useState } from 'react';
import { AiFillStar } from 'react-icons/ai';
import { createFeedback, getMyFeedback } from '../../utils/apis';
import { getApiErrorMessage } from '../../utils/errors';

const BRAND = '#584BAC';

// Private feedback about a launderer you have used. It goes to the admins, not
// onto the launderer's public profile — that is what a rating on an order is
// for. Only launderers you have actually ordered from can be chosen.
function StudentFeedback() {
  const [launderers, setLaunderers] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [launderer, setLaunderer] = useState('');
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    try {
      const res = await getMyFeedback();
      setLaunderers(res.data.launderers || []);
      setHistory(res.data.feedback || []);
    } catch (err) {
      toast({
        position: 'top',
        title: 'Could not load your feedback',
        description: getApiErrorMessage(err),
        status: 'error',
        duration: 3000,
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const submit = async () => {
    if (!launderer || rating < 1 || !message.trim()) {
      toast({
        position: 'top',
        title: 'Choose a launderer, a rating, and write a few words',
        status: 'warning',
        duration: 2500,
      });
      return;
    }
    setSending(true);
    try {
      await createFeedback({ launderer, rating, message: message.trim() });
      toast({
        position: 'top',
        title: 'Feedback sent to the admins',
        status: 'success',
        duration: 2500,
      });
      setRating(0);
      setMessage('');
      await load();
    } catch (err) {
      toast({
        position: 'top',
        title: 'Could not send feedback',
        description: getApiErrorMessage(err),
        status: 'error',
        duration: 3500,
      });
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <Center py="3rem">
        <Spinner color={BRAND} />
      </Center>
    );
  }

  return (
    <Stack gap={6} maxW="42rem" w="100%">
      <Box
        border="1px solid #e2e2e2"
        borderRadius="0.75rem"
        p={{ base: '1rem', md: '1.5rem' }}
        bg="white"
      >
        <Text fontWeight={700} fontSize="1.1rem" mb="0.25rem">
          Give feedback on a launderer
        </Text>
        <Text fontSize="sm" color="gray.500" mb="1rem">
          Goes privately to the LaundriX admins. To rate a single order, use My
          orders.
        </Text>

        {launderers.length === 0 ? (
          <Alert status="info" borderRadius="md" fontSize="sm">
            <AlertIcon />
            You can leave feedback once you have placed an order with a
            launderer.
          </Alert>
        ) : (
          <Stack gap={4}>
            <Select
              placeholder="Choose a launderer"
              value={launderer}
              onChange={(e) => setLaunderer(e.target.value)}
            >
              {launderers.map((l) => (
                <option key={l.username} value={l.username}>
                  {l.username} ({l.orders} order{l.orders === 1 ? '' : 's'})
                </option>
              ))}
            </Select>
            <HStack spacing={1} aria-label="Rating">
              {[1, 2, 3, 4, 5].map((n) => (
                <Box
                  key={n}
                  as="button"
                  type="button"
                  aria-label={`${n} star${n === 1 ? '' : 's'}`}
                  onMouseEnter={() => setHover(n)}
                  onMouseLeave={() => setHover(0)}
                  onClick={() => setRating(n)}
                >
                  <AiFillStar
                    size={28}
                    color={n <= (hover || rating) ? '#F6AD55' : '#CBD5E0'}
                  />
                </Box>
              ))}
            </HStack>
            <Textarea
              placeholder="What went well, or what should improve?"
              value={message}
              maxLength={1000}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
            />
            <Flex>
              <Button
                bg={BRAND}
                color="white"
                _hover={{ bg: '#473a93' }}
                onClick={submit}
                isLoading={sending}
                loadingText="Sending"
              >
                Send feedback
              </Button>
            </Flex>
          </Stack>
        )}
      </Box>

      {history.length > 0 && (
        <Box>
          <Text fontWeight={600} mb="0.5rem">
            Your previous feedback
          </Text>
          <Stack gap={3}>
            {history.map((f) => (
              <Box
                key={f._id}
                border="1px solid #e2e2e2"
                borderRadius="0.6rem"
                p="0.75rem 1rem"
                bg="white"
              >
                <Flex justify="space-between" gap={3} wrap="wrap">
                  <Text fontWeight={600}>{f.launderer?.username}</Text>
                  <Text fontSize="sm" color="gray.500">
                    {'★'.repeat(f.rating)}
                    {'☆'.repeat(5 - f.rating)} ·{' '}
                    {new Date(f.createdAt).toLocaleDateString()}
                  </Text>
                </Flex>
                <Text fontSize="sm" color="gray.700" mt="0.25rem">
                  {f.message}
                </Text>
              </Box>
            ))}
          </Stack>
        </Box>
      )}
    </Stack>
  );
}

export default StudentFeedback;
