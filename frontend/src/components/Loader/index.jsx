import { Flex, Text } from '@chakra-ui/react';
import Lottie from 'lottie-react';
import PropTypes from 'prop-types';
import React from 'react';
import animationData from '../../Animation/PreLoader/laundrix.json';

// The brand's washing animation, sized for a section that is loading. The
// full-screen PreLoader covers the app booting; this covers a panel inside a
// page, so a slow orders list or catalog looks like LaundriX rather than a
// generic spinner.
function Loader({ size, label }) {
  return (
    <Flex
      direction="column"
      align="center"
      justify="center"
      py="2rem"
      w="100%"
      role="status"
      aria-live="polite"
    >
      <Lottie animationData={animationData} style={{ height: size }} />
      {label ? (
        <Text color="lx.muted" fontSize="sm" mt="-0.5rem">
          {label}
        </Text>
      ) : null}
    </Flex>
  );
}

Loader.propTypes = {
  size: PropTypes.string,
  label: PropTypes.string,
};

Loader.defaultProps = { size: '9rem', label: '' };

export default Loader;
