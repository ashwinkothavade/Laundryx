import { Box, Flex, Text } from '@chakra-ui/react';
import PropTypes from 'prop-types';
import { Helmet } from 'react-helmet-async';
import Navbar from '../Navbar';

const POINTS = [
  'Pick a launderer you trust, with real reviews.',
  'Prices come from their price list, never a guess.',
  'Follow every item from pickup to delivery.',
];

// Shared shell for login and signup so both pages stay visually identical.
export default function AuthLayout({ title, statement, children }) {
  return (
    <>
      <Helmet>
        <title>{title}</title>
      </Helmet>
      <Navbar />
      <Flex minH="100vh" pt={['70px', '80px', '90px']}>
        <Flex
          display={{ base: 'none', lg: 'flex' }}
          direction="column"
          justify="center"
          flex="1"
          bg="lx.brand"
          color="lx.paper"
          px="4rem"
          gap="2.5rem"
        >
          <Text
            fontFamily="heading"
            fontSize="3rem"
            lineHeight="1.1"
            maxW="26rem"
          >
            {statement}
          </Text>
          <Box maxW="26rem">
            {POINTS.map((p, i) => (
              <Flex
                key={p}
                gap="1rem"
                py="0.9rem"
                borderTop="1px solid"
                borderColor="whiteAlpha.300"
              >
                <Text color="lx.paper" fontSize="0.8rem" pt="0.2rem">
                  0{i + 1}
                </Text>
                <Text color="whiteAlpha.800">{p}</Text>
              </Flex>
            ))}
          </Box>
        </Flex>
        <Flex flex="1" justify="center" align="center" py="2rem" px="1rem">
          {children}
        </Flex>
      </Flex>
    </>
  );
}

AuthLayout.propTypes = {
  title: PropTypes.string.isRequired,
  statement: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired,
};
