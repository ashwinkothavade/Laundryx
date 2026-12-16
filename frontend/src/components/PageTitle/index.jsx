import { Text } from '@chakra-ui/react';
import PropTypes from 'prop-types';

// One page title for every dashboard section, so the sections read as one
// document. Caslon Display is only used at 32px and up, where its hairlines
// hold.
function PageTitle({ children }) {
  return (
    <Text
      as="h1"
      fontFamily="heading"
      fontWeight={400}
      fontSize={{ base: '2rem', md: '2.6rem' }}
      lineHeight={1.1}
      letterSpacing="-0.01em"
    >
      {children}
    </Text>
  );
}

PageTitle.propTypes = { children: PropTypes.node.isRequired };

export default PageTitle;
