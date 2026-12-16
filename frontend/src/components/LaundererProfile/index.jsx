import {
  Box,
  Button,
  Center,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerContent,
  DrawerFooter,
  DrawerOverlay,
  Flex,
  Grid,
  HStack,
  Spinner,
  Text,
} from '@chakra-ui/react';
import React, { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { AiFillStar, AiOutlineStar } from 'react-icons/ai';
import { getLaundererCatalog, getLaundererReviews } from '../../utils/apis';
import { formatDate } from '../../utils/format';

export function Stars({ value, size }) {
  return (
    <HStack spacing="1px" color="lx.amber" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) =>
        n <= Math.round(value) ? (
          <AiFillStar key={n} size={size} />
        ) : (
          <AiOutlineStar key={n} size={size} />
        )
      )}
    </HStack>
  );
}

Stars.propTypes = { value: PropTypes.number, size: PropTypes.number };
Stars.defaultProps = { value: 0, size: 16 };

// A square monogram in the display face. Launderers have no photo, and an
// initial reads as a deliberate mark rather than a missing image.
export function Monogram({ name, size }) {
  return (
    <Flex
      boxSize={size}
      flexShrink={0}
      align="center"
      justify="center"
      bg="lx.brand"
      color="white"
      borderRadius="sm"
      fontFamily="heading"
      fontWeight={600}
      fontSize={`calc(${size} * 0.5)`}
      lineHeight={1}
    >
      {(name || '?').charAt(0).toUpperCase()}
    </Flex>
  );
}

Monogram.propTypes = { name: PropTypes.string, size: PropTypes.string };
Monogram.defaultProps = { name: '', size: '3rem' };

function SectionLabel({ children }) {
  return (
    <Text
      fontSize="xs"
      fontWeight={700}
      letterSpacing="0.1em"
      textTransform="uppercase"
      color="lx.muted"
      mb="0.75rem"
    >
      {children}
    </Text>
  );
}

SectionLabel.propTypes = { children: PropTypes.node.isRequired };

// What a student sees when they click a launderer: who they are, what they
// are rated, what they charge, where they collect, and what other students
// said — enough to decide without leaving the order page.
function LaundererProfile({
  launderer,
  isOpen,
  onClose,
  onChoose,
  isSelected,
}) {
  const username = launderer?.username;
  const [catalog, setCatalog] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    if (!isOpen || !username) return undefined;
    let live = true;
    setLoading(true);
    setShowAll(false);
    Promise.allSettled([
      getLaundererCatalog(username),
      getLaundererReviews(username),
    ]).then(([cat, rev]) => {
      if (!live) return;
      setCatalog(cat.status === 'fulfilled' ? cat.value.data.items || [] : []);
      setReviews(
        rev.status === 'fulfilled' ? rev.value.data.reviews || [] : []
      );
      setLoading(false);
    });
    return () => {
      live = false;
    };
  }, [isOpen, username]);

  const grouped = useMemo(() => {
    const map = new Map();
    catalog.forEach((c) => {
      if (!map.has(c.clothingType)) map.set(c.clothingType, []);
      map.get(c.clothingType).push(c);
    });
    return [...map.entries()];
  }, [catalog]);

  const distribution = useMemo(() => {
    const counts = [0, 0, 0, 0, 0];
    reviews.forEach((r) => {
      counts[r.rating - 1] += 1;
    });
    return counts;
  }, [reviews]);

  if (!launderer) return null;

  const avg = launderer.avgRating || 0;
  const count = reviews.length || launderer.reviewCount || 0;
  const shown = showAll ? reviews : reviews.slice(0, 4);
  const areas = launderer.serviceAreas || [];
  const slots = launderer.availableTimeSlots || [];

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      placement="right"
      size={{ base: 'full', md: 'md' }}
    >
      <DrawerOverlay bg="blackAlpha.500" />
      <DrawerContent bg="lx.paper" borderLeft="1px solid" borderColor="lx.line">
        <DrawerCloseButton top="1rem" right="1rem" borderRadius="md" />
        <DrawerBody
          px={{ base: '1.25rem', md: '2rem' }}
          pt="3.5rem"
          pb="1.5rem"
        >
          {/* Masthead */}
          <HStack spacing={4} align="flex-start" mb="1.5rem">
            <Monogram name={launderer.username} size="4rem" />
            <Box>
              <Text
                as="h2"
                fontFamily="heading"
                fontWeight={600}
                fontSize="2rem"
                lineHeight={1.1}
              >
                {launderer.username}
              </Text>
              <HStack spacing={2} mt="0.4rem">
                <Stars value={avg} />
                <Text fontSize="sm" color="lx.muted">
                  {avg
                    ? `${avg.toFixed(1)} · ${count} review${count === 1 ? '' : 's'}`
                    : 'No reviews yet'}
                </Text>
              </HStack>
            </Box>
          </HStack>

          {/* Key facts */}
          <Grid
            templateColumns="repeat(3, 1fr)"
            borderTop="1px solid"
            borderBottom="1px solid"
            borderColor="lx.line"
            py="1rem"
            mb="2rem"
          >
            {[
              ['From', launderer.itemCount ? `₹${launderer.minPrice}` : '—'],
              ['Items', String(launderer.itemCount || 0)],
              [
                'Express',
                launderer.expressSurcharge > 0
                  ? `+₹${launderer.expressSurcharge}`
                  : 'No',
              ],
            ].map(([k, v], i) => (
              <Box
                key={k}
                pl={i ? '1rem' : 0}
                borderLeft={i ? '1px solid' : 'none'}
                borderColor="lx.line"
              >
                <Text
                  fontSize="xs"
                  color="lx.muted"
                  textTransform="uppercase"
                  letterSpacing="0.08em"
                  fontWeight={600}
                >
                  {k}
                </Text>
                <Text
                  fontFamily="heading"
                  fontWeight={600}
                  fontSize="1.5rem"
                  lineHeight={1.2}
                >
                  {v}
                </Text>
              </Box>
            ))}
          </Grid>

          {/* Coverage and hours */}
          <Box mb="2rem">
            <SectionLabel>Collects from</SectionLabel>
            <Text mb="1.25rem">
              {areas.length
                ? areas.join(', ')
                : 'Anywhere on campus (no restriction stated)'}
            </Text>
            <SectionLabel>Pickup and delivery slots</SectionLabel>
            <Text>
              {slots.length
                ? slots.join('  ·  ')
                : 'The standard campus time slots'}
            </Text>
          </Box>

          {/* Price list */}
          <Box mb="2rem">
            <SectionLabel>Price list</SectionLabel>
            {loading ? (
              <Center py="1.5rem">
                <Spinner />
              </Center>
            ) : grouped.length === 0 ? (
              <Text color="lx.muted">No items listed yet.</Text>
            ) : (
              <Box borderTop="1px solid" borderColor="lx.line">
                {grouped.map(([type, rows]) => (
                  <Flex
                    key={type}
                    justify="space-between"
                    gap={4}
                    py="0.65rem"
                    borderBottom="1px solid"
                    borderColor="lx.line"
                  >
                    <Text fontWeight={600}>{type}</Text>
                    <Box textAlign="right">
                      {rows.map((r) => (
                        <Text key={r._id} fontSize="sm">
                          <Text as="span" color="lx.muted">
                            {r.washType}{' '}
                          </Text>
                          <Text as="span" fontWeight={600}>
                            ₹{r.price}
                          </Text>
                        </Text>
                      ))}
                    </Box>
                  </Flex>
                ))}
              </Box>
            )}
          </Box>

          {/* Reviews */}
          <Box>
            <SectionLabel>Reviews</SectionLabel>
            {loading ? (
              <Center py="1.5rem">
                <Spinner />
              </Center>
            ) : reviews.length === 0 ? (
              <Text color="lx.muted">
                Nobody has reviewed {launderer.username} yet. Orders can be
                rated once delivered.
              </Text>
            ) : (
              <>
                <Flex gap="1.5rem" align="center" mb="1.5rem">
                  <Box>
                    <Text
                      fontFamily="heading"
                      fontWeight={600}
                      fontSize="3rem"
                      lineHeight={1}
                    >
                      {avg.toFixed(1)}
                    </Text>
                    <Text fontSize="xs" color="lx.muted">
                      out of 5
                    </Text>
                  </Box>
                  <Box flex={1}>
                    {[5, 4, 3, 2, 1].map((star) => {
                      const n = distribution[star - 1];
                      const pct = reviews.length
                        ? (n / reviews.length) * 100
                        : 0;
                      return (
                        <Flex
                          key={star}
                          align="center"
                          gap={2}
                          fontSize="xs"
                          color="lx.muted"
                          mb="3px"
                        >
                          <Text w="0.6rem">{star}</Text>
                          <Box
                            flex={1}
                            h="6px"
                            bg="lx.line"
                            borderRadius="full"
                            overflow="hidden"
                          >
                            <Box h="100%" w={`${pct}%`} bg="lx.amber" />
                          </Box>
                          <Text w="1.2rem" textAlign="right">
                            {n}
                          </Text>
                        </Flex>
                      );
                    })}
                  </Box>
                </Flex>
                {shown.map((r) => (
                  <Box
                    key={r._id}
                    py="1rem"
                    borderTop="1px solid"
                    borderColor="lx.line"
                  >
                    <Flex justify="space-between" align="center" mb="0.25rem">
                      <HStack spacing={2}>
                        <Stars value={r.rating} size={14} />
                        <Text fontWeight={600} fontSize="sm">
                          {r.student?.username || 'Student'}
                        </Text>
                      </HStack>
                      <Text fontSize="xs" color="lx.muted">
                        {formatDate(r.createdAt)}
                      </Text>
                    </Flex>
                    {r.comment ? (
                      <Text fontSize="sm">{r.comment}</Text>
                    ) : (
                      <Text fontSize="sm" color="lx.muted">
                        Rated without a comment.
                      </Text>
                    )}
                  </Box>
                ))}
                {reviews.length > 4 && (
                  <Button
                    variant="outline"
                    size="sm"
                    mt="0.5rem"
                    onClick={() => setShowAll((v) => !v)}
                  >
                    {showAll
                      ? 'Show fewer'
                      : `Show all ${reviews.length} reviews`}
                  </Button>
                )}
              </>
            )}
          </Box>
        </DrawerBody>
        <DrawerFooter
          borderTop="1px solid"
          borderColor="lx.line"
          bg="white"
          gap={3}
        >
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
          <Button
            flex={1}
            isDisabled={isSelected}
            onClick={() => onChoose(launderer.username)}
          >
            {isSelected ? 'Currently selected' : `Choose ${launderer.username}`}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}

LaundererProfile.propTypes = {
  launderer: PropTypes.shape({
    username: PropTypes.string.isRequired,
    avgRating: PropTypes.number,
    reviewCount: PropTypes.number,
    itemCount: PropTypes.number,
    minPrice: PropTypes.number,
    expressSurcharge: PropTypes.number,
    serviceAreas: PropTypes.arrayOf(PropTypes.string),
    availableTimeSlots: PropTypes.arrayOf(PropTypes.string),
  }),
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onChoose: PropTypes.func.isRequired,
  isSelected: PropTypes.bool,
};

LaundererProfile.defaultProps = { launderer: null, isSelected: false };

export default LaundererProfile;
