import {
  Box,
  Button,
  Flex,
  HStack,
  Image,
  Text,
  useToast,
} from '@chakra-ui/react';
import React from 'react';
import { useNavigate } from 'react-router-dom';
import useAuthStore from '../Store/AuthStore';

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
          as="h1"
          fontWeight={700}
          fontSize={{ base: '2.8rem', md: '4rem' }}
          lineHeight={1.02}
          letterSpacing="-0.01em"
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
      <Box position="relative" w="100%" maxW="34rem">
        <Image
          src="/assets/LandingImg.svg"
          alt="Laundry being washed and ironed"
          w="100%"
        />
      </Box>
    </Flex>
  );
}

export default Hero;
