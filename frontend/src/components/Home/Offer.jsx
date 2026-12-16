import { Box, Flex, Grid, Image, Text } from '@chakra-ui/react';
import React from 'react';
import PropTypes from 'prop-types';

const SERVICE_IMAGES = ['Wash.svg', 'PowerClean.svg', 'DryClean.svg'];
const STEP_IMAGES = ['Calendar.svg', 'Delivery.svg', 'Tshirt.svg'];

const SERVICES = [
  [
    'Wash & iron',
    'Everyday wear, washed, dried and pressed. The default for shirts, trousers and kurtas.',
  ],
  [
    'Power clean',
    'A longer, hotter cycle for bedsheets, towels, jeans and anything that has had a hard week.',
  ],
  [
    'Dry clean',
    'For jackets, suits and fabrics that should never meet a washing machine.',
  ],
];

const STEPS = [
  [
    '01',
    'Choose a launderer',
    'Compare ratings, reviews and price lists. Each launderer sets their own prices and the areas they collect from.',
  ],
  [
    '02',
    'Book a slot',
    'Pick a pickup and delivery time from the slots that launderer actually offers, or drop clothes off yourself.',
  ],
  [
    '03',
    'Follow it home',
    'See each item move from received to washing to ready to returned. Pay online and rate the service afterwards.',
  ],
];

function Heading({ children }) {
  return (
    <Box mb="2rem">
      <Text
        as="h2"
        fontWeight={700}
        fontSize={{ base: '2rem', md: '2.6rem' }}
        lineHeight={1.1}
      >
        {children}
      </Text>
    </Box>
  );
}

Heading.propTypes = {
  children: PropTypes.node.isRequired,
};

export default function Offer() {
  return (
    <>
      <Box
        maxW="72rem"
        mx="auto"
        px={{ base: '1.25rem', md: '2rem' }}
        py={{ base: '3rem', md: '4rem' }}
      >
        <Heading>What you can book</Heading>
        <Grid
          templateColumns={{ base: '1fr', md: 'repeat(3, 1fr)' }}
          borderTop="1px solid"
          borderColor="lx.brand"
        >
          {SERVICES.map(([title, body], i) => (
            <Box
              key={title}
              py="1.5rem"
              pr={{ md: '2rem' }}
              pl={{ md: i ? '2rem' : 0 }}
              borderLeft={{ md: i ? '1px solid' : 'none' }}
              borderBottom={{ base: '1px solid', md: 'none' }}
              borderColor="lx.line"
            >
              <Image
                src={`/assets/${SERVICE_IMAGES[i]}`}
                alt=""
                h="11rem"
                w="100%"
                objectFit="contain"
                mb="1rem"
              />
              <Text fontWeight={600} fontSize="1.4rem" mb="0.5rem">
                {title}
              </Text>
              <Text color="lx.muted">{body}</Text>
            </Box>
          ))}
        </Grid>
        <Text fontSize="sm" color="lx.muted" mt="0.5rem">
          Prices are set by each launderer and shown before you order.
        </Text>
      </Box>

      <Box id="how" bg="lx.brand" color="lx.paper">
        <Box
          maxW="72rem"
          mx="auto"
          px={{ base: '1.25rem', md: '2rem' }}
          py={{ base: '3rem', md: '5rem' }}
        >
          <Box mb="2.5rem">
            <Text
              as="h2"
              fontWeight={700}
              fontSize={{ base: '2rem', md: '2.6rem' }}
              lineHeight={1.1}
            >
              Three steps, no phone calls
            </Text>
          </Box>
          <Grid
            templateColumns={{ base: '1fr', md: 'repeat(3, 1fr)' }}
            gap={{ base: '2rem', md: '3rem' }}
          >
            {STEPS.map(([n, title, body], i) => (
              <Box
                key={n}
                borderTop="1px solid"
                borderColor="whiteAlpha.500"
                pt="1rem"
              >
                <Flex align="center" gap={4} mb="0.75rem">
                  <Box bg="white" borderRadius="0.75rem" p="0.5rem">
                    <Image
                      src={`/assets/${STEP_IMAGES[i]}`}
                      alt=""
                      boxSize="4.5rem"
                      objectFit="contain"
                    />
                  </Box>
                  <Text fontSize="3rem" lineHeight={1} color="lx.paper">
                    {n}
                  </Text>
                </Flex>
                <Text fontWeight={700} fontSize="1.15rem" mb="0.4rem">
                  {title}
                </Text>
                <Text color="whiteAlpha.800">{body}</Text>
              </Box>
            ))}
          </Grid>
        </Box>
      </Box>
    </>
  );
}
