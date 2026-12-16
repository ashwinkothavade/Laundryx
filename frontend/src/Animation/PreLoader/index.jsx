import { Flex, Spinner, Text } from '@chakra-ui/react';

function PreLoader() {
  return (
    <Flex
      direction="column"
      align="center"
      justify="center"
      height="100vh"
      gap="1rem"
    >
      <Text fontSize="2rem" color="lx.brand">
        LaundriX
      </Text>
      <Spinner color="lx.brand" thickness="2px" />
    </Flex>
  );
}

export default PreLoader;
