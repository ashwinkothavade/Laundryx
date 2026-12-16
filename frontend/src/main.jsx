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

// Design language: the original LaundriX purple. A single violet brand colour,
// white surfaces, soft lavender tints, rounded corners and gentle shadows,
// set in Hanken Grotesk. Colours live here so a page never hard-codes a
// second purple.
const purple = {
  50: '#F3EFFA',
  100: '#E5E0F3',
  200: '#CBC1E8',
  300: '#AFA2D9',
  400: '#9080C8',
  500: '#584BAC',
  600: '#473A93',
  700: '#38296B',
  800: '#2A1E5C',
  900: '#1E1448',
};

const theme = extendTheme({
  fonts: {
    heading: "'Hanken Grotesk', system-ui, sans-serif",
    body: "'Hanken Grotesk', system-ui, sans-serif",
  },
  colors: {
    lx: {
      ink: '#292929',
      muted: '#5F5F6B',
      paper: '#FFFFFF',
      line: '#E2E2E2',
      brand: '#584BAC',
      brandDark: '#473A93',
      brandTint: '#F3EFFA',
      amber: '#F5A524',
    },
    // The legacy colorScheme names still used around the app resolve to the
    // brand scale, so a button never falls back to Chakra's stock colours.
    purple,
    pink: purple,
    // Info alerts and links default to Chakra's blue; keep them in the brand.
    blue: purple,
    brand: purple,
    lxPurple: '#584BAC',
    lxRed: '#CE1567',
    lxBlack: '#292929',
    lxLightPurple: '#F8EFFF',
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
      // Keyboard users need to see where they are; Chakra's default ring is
      // faint on white.
      ':focus-visible': {
        outline: '2px solid #584BAC',
        outlineOffset: '2px',
      },
    },
  },
  components: {
    Heading: { baseStyle: { fontWeight: 700 } },
    Button: {
      baseStyle: { fontWeight: 600 },
      defaultProps: { colorScheme: 'brand' },
      variants: {
        outline: {
          borderColor: 'lx.brand',
          color: 'lx.brand',
          _hover: { bg: 'lx.brandTint' },
        },
        ghost: { _hover: { bg: 'lx.brandTint' } },
      },
    },
    Input: {
      defaultProps: { focusBorderColor: 'lx.brand' },
      variants: {
        outline: { field: { borderColor: 'gray.300' } },
      },
    },
    Textarea: { defaultProps: { focusBorderColor: 'lx.brand' } },
    NumberInput: { defaultProps: { focusBorderColor: 'lx.brand' } },
    Checkbox: { defaultProps: { colorScheme: 'brand' } },
    Radio: { defaultProps: { colorScheme: 'brand' } },
    Switch: { defaultProps: { colorScheme: 'brand' } },
    Tabs: { defaultProps: { colorScheme: 'brand' } },
    Progress: { defaultProps: { colorScheme: 'brand' } },
    Spinner: { defaultProps: { color: 'lx.brand' } },
    Table: {
      variants: {
        simple: {
          th: {
            textTransform: 'none',
            letterSpacing: 'normal',
            fontWeight: 600,
            fontSize: 'sm',
            color: 'lx.muted',
          },
        },
      },
    },
    // One look for every modal and alert dialog (AlertDialog reads this same
    // theme). Each modal used to hard-code its own border colour, radius and
    // footer spacing, which is why no two of them matched.
    Modal: {
      baseStyle: {
        overlay: { bg: 'blackAlpha.600', backdropFilter: 'blur(2px)' },
        dialog: {
          borderRadius: '1rem',
          overflow: 'hidden',
          boxShadow: '0 20px 50px rgba(41, 41, 41, 0.25)',
        },
        header: {
          fontWeight: 700,
          fontSize: 'lg',
          color: 'gray.800',
          borderBottom: '1px solid',
          borderColor: 'gray.100',
          pb: 3,
        },
        closeButton: { top: 3, borderRadius: 'full' },
        body: { py: 5 },
        footer: {
          gap: 2,
          borderTop: '1px solid',
          borderColor: 'gray.100',
          bg: 'gray.50',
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
