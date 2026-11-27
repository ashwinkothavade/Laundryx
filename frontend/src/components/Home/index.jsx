import { Box, Center } from '@chakra-ui/react';
import React from 'react';
import ContactSection from './Contact';
import Hero from './Hero';
import ServiceCard from './ServiceCard';
import WorkingCard from './WorkingCard';

// Sections are a screen tall on a desktop, where that framing works, and size
// to their content on a phone.
//
// They were pinned to height: 100vh at every width. On a phone the cards stack
// into a column far taller than the viewport, so the content overflowed its own
// box and landed on the section below — that was the overlapping text. Forcing
// a minimum of 100vh instead fixes the overlap but leaves a screen of empty
// space under the shorter sections, so on a phone they simply grow.
function Main() {
  return (
    <Box
      pt={['3.5rem', '4rem', '5rem']}
      sx={{ '& > *': { py: { base: '2rem', md: 0 } } }}
    >
      <Center minH={{ base: 'auto', md: '100vh' }}>
        <Hero />
      </Center>
      <Box minH={{ base: 'auto', md: '100vh' }}>
        <ServiceCard />
      </Box>
      <Box minH={{ base: 'auto', md: '100vh' }}>
        <WorkingCard />
      </Box>
      <Center minH={{ base: 'auto', md: '100vh' }}>
        <ContactSection />
      </Center>
    </Box>
  );
}

export default Main;
