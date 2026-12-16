import { Box } from '@chakra-ui/react';
import React from 'react';
import ContactSection from './Contact';
import Hero from './Hero';
import Offer from './Offer';

function Main() {
  return (
    <Box pt={['3.5rem', '4rem', '5rem']}>
      <Hero />
      <Offer />
      <ContactSection />
      <Box
        borderTop="1px solid"
        borderColor="lx.line"
        py="1.5rem"
        textAlign="center"
        fontSize="sm"
        color="lx.muted"
      >
        LaundriX · laundry for campus communities
      </Box>
    </Box>
  );
}

export default Main;
