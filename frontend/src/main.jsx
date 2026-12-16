import { ChakraProvider, extendTheme } from '@chakra-ui/react';
import React from 'react';
import ReactDOM from 'react-dom/client';

import { HelmetProvider } from 'react-helmet-async';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './index.css';

const breakpoints = {
  base: '0px',
  xs: '420px',
  sm: '520px',
  md: '768px',
  lg: '960px',
  xl: '1200px',
  '2xl': '1536px',
};

// Design language: "ink and paper". Warm off-white ground, near-black ink,
// one deep-teal brand colour, hairline borders instead of drop shadows, small
// radii, a serif for display type and tabular numerals for money. Pages
// should lean on type and spacing, not on tinted icon tiles and soft shadows.
const theme = extendTheme({
  fonts: {
    heading: "'Fraunces', Georgia, serif",
    body: "'Hanken Grotesk', system-ui, sans-serif",
  },
  colors: {
    lx: {
      ink: '#1A1D1F',
      muted: '#5E6468',
      paper: '#F6F3EE',
      line: '#DDD7CC',
      brand: '#0B5D57',
      brandDark: '#084A45',
      brandTint: '#E6F0EE',
      amber: '#C98A0B',
    },
    // The legacy colorScheme names still used around the app resolve to the
    // brand scale, so a button never falls back to Chakra's stock purple.
    purple: {
      50: '#E6F0EE',
      100: '#CFE3E0',
      200: '#A5CCC7',
      300: '#74B0A9',
      400: '#3F8E86',
      500: '#0B5D57',
      600: '#084A45',
      700: '#063B37',
      800: '#042C29',
      900: '#021D1B',
    },
    pink: {
      50: '#E6F0EE',
      100: '#CFE3E0',
      200: '#A5CCC7',
      300: '#74B0A9',
      400: '#3F8E86',
      500: '#0B5D57',
      600: '#084A45',
      700: '#063B37',
      800: '#042C29',
      900: '#021D1B',
    },
    brand: {
      50: '#E6F0EE',
      100: '#CFE3E0',
      200: '#A5CCC7',
      300: '#74B0A9',
      400: '#3F8E86',
      500: '#0B5D57',
      600: '#084A45',
      700: '#063B37',
      800: '#042C29',
      900: '#021D1B',
    },
    lxPurple: '#0B5D57',
    lxRed: '#0B5D57',
    lxBlack: '#1A1D1F',
    lxLightPurple: '#E6F0EE',
  },
  breakpoints,
  styles: {
    global: {
      body: {
        bg: 'lx.paper',
        color: 'lx.ink',
        fontFeatureSettings: "'tnum' 1",
        WebkitFontSmoothing: 'antialiased',
      },
      'h1, h2, h3': { letterSpacing: '-0.01em' },
      // Keyboard users need to see where they are; Chakra's default ring is
      // faint on the paper background.
      ':focus-visible': {
        outline: '2px solid #0B5D57',
        outlineOffset: '2px',
      },
      // The bell shake is decorative and repeats forever.
      '@media (prefers-reduced-motion: reduce)': {
        '*, *::before, *::after': {
          animation: 'none !important',
          transition: 'none !important',
        },
      },
    },
  },
  components: {
    Heading: { baseStyle: { fontWeight: 600 } },
    Button: {
      baseStyle: { borderRadius: 'md', fontWeight: 600, boxShadow: 'none' },
      defaultProps: { colorScheme: 'brand' },
      variants: {
        outline: {
          borderColor: 'lx.ink',
          color: 'lx.ink',
          _hover: { bg: 'lx.paper' },
        },
        ghost: { _hover: { bg: 'blackAlpha.50' } },
      },
    },
    Input: {
      defaultProps: { focusBorderColor: 'lx.brand' },
      variants: {
        outline: {
          field: {
            bg: 'white',
            borderColor: 'lx.line',
            borderRadius: 'md',
            _hover: { borderColor: 'lx.ink' },
          },
        },
      },
    },
    Textarea: { defaultProps: { focusBorderColor: 'lx.brand' } },
    NumberInput: { defaultProps: { focusBorderColor: 'lx.brand' } },
    Checkbox: { defaultProps: { colorScheme: 'brand' } },
    Radio: { defaultProps: { colorScheme: 'brand' } },
    Switch: { defaultProps: { colorScheme: 'brand' } },
    Tabs: { defaultProps: { colorScheme: 'brand' } },
    Progress: { defaultProps: { colorScheme: 'brand' } },
    Spinner: { baseStyle: { color: 'lx.brand' } },
    Tag: { baseStyle: { container: { borderRadius: 'sm', fontWeight: 600 } } },
    Badge: {
      baseStyle: {
        borderRadius: 'sm',
        fontWeight: 600,
        letterSpacing: '0.02em',
      },
    },
    // One look for every modal and alert dialog (AlertDialog reads this same
    // theme). Each modal used to hard-code its own border colour, radius and
    // footer spacing, which is why no two of them matched.
    Modal: {
      baseStyle: {
        overlay: { bg: 'blackAlpha.600' },
        dialog: {
          borderRadius: 'lg',
          overflow: 'hidden',
          bg: 'white',
          boxShadow: '0 24px 60px rgba(26, 29, 31, 0.25)',
        },
        header: {
          fontFamily: 'heading',
          fontWeight: 600,
          fontSize: 'xl',
          color: 'lx.ink',
          borderBottom: '1px solid',
          borderColor: 'lx.line',
          pb: 3,
        },
        closeButton: { top: 3, borderRadius: 'md' },
        body: { py: 5 },
        footer: {
          gap: 2,
          borderTop: '1px solid',
          borderColor: 'lx.line',
          bg: 'lx.paper',
        },
      },
    },
  },
});
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ChakraProvider theme={theme}>
      <BrowserRouter>
        <HelmetProvider>
          <App />
        </HelmetProvider>
      </BrowserRouter>
    </ChakraProvider>
  </React.StrictMode>
);
