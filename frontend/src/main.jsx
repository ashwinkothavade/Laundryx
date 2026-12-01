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

const theme = extendTheme({
  colors: {
    lxPurple: '#584BAC',
    lxRed: '#CE1567',
    lxBlack: '#292929',
    lxLightPurple: '#F8EFFF',
  },
  breakpoints,
  components: {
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
