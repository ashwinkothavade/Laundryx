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

// Design language: Loom (Hallmark). Ecru paper, warm near-black ink, one deep
// indigo used as a fill or a line, Libre Caslon Display for large type only,
// square corners, ruled rows instead of cards and no shadows.
const theme = extendTheme({
  fonts: {
    heading: "'Libre Caslon Display', 'Libre Caslon Text', Georgia, serif",
    body: "'Hanken Grotesk', system-ui, sans-serif",
    mono: "'DM Mono', ui-monospace, monospace",
  },
  radii: {
    none: '0',
    sm: '0',
    base: '0',
    md: '0',
    lg: '0',
    xl: '0',
    '2xl': '0',
    '3xl': '0',
    full: '0',
  },
  shadows: {
    xs: 'none',
    sm: 'none',
    base: 'none',
    md: 'none',
    lg: 'none',
    xl: 'none',
    '2xl': 'none',
    outline: 'none',
  },
  colors: {
    green: {
      50: '#EEF1E8',
      100: '#DCE5D3',
      200: '#C2D1B4',
      300: '#9FB88B',
      400: '#6E9159',
      500: '#4C6B3A',
      600: '#3C5530',
      700: '#2F4A2A',
      800: '#243A21',
      900: '#192818',
    },
    red: {
      50: '#F8EAE8',
      100: '#F0D0CC',
      200: '#E2A9A2',
      300: '#D17D74',
      400: '#C25147',
      500: '#B3261E',
      600: '#951F18',
      700: '#771913',
      800: '#59120E',
      900: '#3B0C09',
    },
    gray: {
      50: '#F4F0E6',
      100: '#ECE4D5',
      200: '#CEC6B8',
      300: '#B8AD9C',
      400: '#8C8276',
      500: '#5E5650',
      600: '#4A433E',
      700: '#352F2A',
      800: '#262019',
      900: '#1D1713',
    },
    lx: {
      ink: '#1D1713',
      muted: '#5E5650',
      paper: '#F4F0E6',
      line: '#CEC6B8',
      brand: '#1D3172',
      brandDark: '#314A94',
      brandTint: '#ECE4D5',
      amber: '#1D3172',
    },
    // The legacy colorScheme names still used around the app resolve to the
    // brand scale, so a button never falls back to Chakra's stock purple.
    purple: {
      50: '#ECE4D5',
      100: '#D4DAEC',
      200: '#A9B4D6',
      300: '#7F8FC4',
      400: '#5568A8',
      500: '#1D3172',
      600: '#314A94',
      700: '#15245A',
      800: '#0F1B47',
      900: '#0A1233',
    },
    pink: {
      50: '#ECE4D5',
      100: '#D4DAEC',
      200: '#A9B4D6',
      300: '#7F8FC4',
      400: '#5568A8',
      500: '#1D3172',
      600: '#314A94',
      700: '#15245A',
      800: '#0F1B47',
      900: '#0A1233',
    },
    brand: {
      50: '#ECE4D5',
      100: '#D4DAEC',
      200: '#A9B4D6',
      300: '#7F8FC4',
      400: '#5568A8',
      500: '#1D3172',
      600: '#314A94',
      700: '#15245A',
      800: '#0F1B47',
      900: '#0A1233',
    },
    lxPurple: '#1D3172',
    lxRed: '#1D3172',
    lxBlack: '#1D1713',
    lxLightPurple: '#ECE4D5',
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
      'h1, h2, h3': { letterSpacing: '-0.01em', fontWeight: 400 },
      // Keyboard users need to see where they are; Chakra's default ring is
      // faint on the paper background.
      ':focus-visible': {
        outline: '2px solid #1D3172',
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
    Table: {
      variants: {
        simple: {
          th: {
            fontFamily: 'body',
            textTransform: 'none',
            letterSpacing: 'normal',
            fontWeight: 500,
            fontSize: 'sm',
            color: 'lx.muted',
            borderColor: 'lx.ink',
          },
          td: { borderColor: 'lx.line' },
        },
      },
    },
    Heading: { baseStyle: { fontWeight: 400 } },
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
        overlay: { bg: 'rgba(29, 23, 19, 0.55)' },
        dialog: {
          borderRadius: '0',
          overflow: 'hidden',
          bg: 'lx.paper',
          border: '1px solid',
          borderColor: 'lx.ink',
          boxShadow: 'none',
        },
        header: {
          fontWeight: 500,
          fontSize: 'xl',
          color: 'lx.ink',
          borderBottom: '1px solid',
          borderColor: 'lx.line',
          pb: 3,
        },
        closeButton: { top: 3, borderRadius: '0' },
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
