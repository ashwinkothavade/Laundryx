import { Box, Button, Flex, HStack, Text, useToast } from '@chakra-ui/react';
import React from 'react';
import { useNavigate } from 'react-router-dom';
import useAuthStore from '../Store/AuthStore';

const STAGES = ['Received', 'Washing', 'Ready', 'Returned'];

// Not an illustration: a slice of the product itself. It shows the thing the
// app is actually for, an order whose items can be followed one by one.
function OrderTicket() {
  const rows = [
    ['4 × Shirt', 'Wash & Iron', 120, 'Ready'],
    ['2 × Trouser', 'Wash & Iron', 80, 'Washing'],
    ['1 × Bedsheet', 'Wash & Fold', 70, 'Washing'],
  ];
  return (
    <Box
      bg="white"
      border="1px solid"
      borderColor="lx.ink"
      borderRadius="md"
      p="1.5rem"
      w="100%"
      maxW="26rem"
      transform={{ base: 'none', lg: 'rotate(1.2deg)' }}
      boxShadow="8px 8px 0 0 var(--chakra-colors-lx-brand)"
    >
      <Flex justify="space-between" align="baseline" mb="1rem">
        <Text fontFamily="heading" fontWeight={600} fontSize="1.3rem">
          Order #4F2A1C
        </Text>
        <Text
          fontSize="xs"
          fontWeight={700}
          letterSpacing="0.1em"
          color="lx.brand"
        >
          IN PROGRESS
        </Text>
      </Flex>
      {rows.map(([name, wash, price, stage]) => (
        <Flex
          key={name}
          justify="space-between"
          align="center"
          py="0.6rem"
          borderTop="1px dotted"
          borderColor="lx.line"
          fontSize="sm"
        >
          <Box>
            <Text fontWeight={600}>{name}</Text>
            <Text color="lx.muted" fontSize="xs">
              {wash}
            </Text>
          </Box>
          <HStack spacing={4}>
            <Text
              fontSize="xs"
              fontWeight={700}
              px="0.5rem"
              py="2px"
              borderRadius="sm"
              bg={stage === 'Ready' ? 'lx.brand' : 'lx.paper'}
              color={stage === 'Ready' ? 'white' : 'lx.ink'}
            >
              {stage}
            </Text>
            <Text fontWeight={600} w="3rem" textAlign="right">
              ₹{price}
            </Text>
          </HStack>
        </Flex>
      ))}
      <Flex mt="1.25rem" gap="4px">
        {STAGES.map((s, i) => (
          <Box key={s} flex={1}>
            <Box h="4px" bg={i < 2 ? 'lx.brand' : 'lx.line'} mb="0.35rem" />
            <Text fontSize="10px" color="lx.muted" letterSpacing="0.04em">
              {s}
            </Text>
          </Box>
        ))}
      </Flex>
    </Box>
  );
}

function Hero() {
  const navigate = useNavigate();
  const toast = useToast();
  const { isAuth, userRole } = useAuthStore((state) => ({
    isAuth: state.isAuth,
    userRole: state.userRole,
  }));

  const go = () => {
    if (!isAuth) {
      toast({
        title:
          userRole === 'customer'
            ? 'Please login to place an order'
            : 'Login required',
        status: 'error',
        duration: 3000,
        isClosable: true,
        position: 'top',
      });
      navigate('/login');
      return;
    }
    navigate(userRole === 'customer' ? '/dashboard/place-order' : '/dashboard');
  };

  return (
    <Flex
      maxW="72rem"
      mx="auto"
      px={{ base: '1.25rem', md: '2rem' }}
      pt={{ base: '2rem', md: '4rem' }}
      pb={{ base: '3rem', md: '5rem' }}
      align="center"
      justify="space-between"
      gap={{ base: '3rem', lg: '4rem' }}
      direction={{ base: 'column', lg: 'row' }}
    >
      <Box maxW="34rem">
        <Text
          fontSize="xs"
          fontWeight={700}
          letterSpacing="0.12em"
          textTransform="uppercase"
          color="lx.brand"
          mb="1rem"
        >
          Campus laundry, run properly
        </Text>
        <Text
          as="h1"
          fontFamily="heading"
          fontWeight={600}
          fontSize={{ base: '2.8rem', md: '4rem' }}
          lineHeight={1.02}
          letterSpacing="-0.02em"
          mb="1.5rem"
        >
          Clothes collected.
          <br />
          Washed. Returned.
        </Text>
        <Text
          fontSize={{ base: '1.05rem', md: '1.2rem' }}
          color="lx.muted"
          mb="2rem"
          maxW="28rem"
        >
          Pick a launderer, read what other students said about them, book a
          pickup and follow every item until it is back at your door.
        </Text>
        <HStack spacing={4}>
          <Button size="lg" onClick={go}>
            {userRole === 'customer' ? 'Place an order' : 'Go to dashboard'}
          </Button>
          <Button
            as="a"
            href="#how"
            size="lg"
            variant="ghost"
            textDecoration="underline"
          >
            How it works
          </Button>
        </HStack>
      </Box>
      <OrderTicket />
    </Flex>
  );
}

export default Hero;
