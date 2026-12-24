import {
  Accordion,
  AccordionButton,
  AccordionIcon,
  AccordionItem,
  AccordionPanel,
  Button,
  HStack,
  Stack,
  Text,
  useToast,
} from '@chakra-ui/react';
import { LuIndianRupee } from 'react-icons/lu';
import useOrderStore from '../Store/OrderStore';

function OrderItemsAccordion() {
  const { order, clearItems } = useOrderStore();
  const toast = useToast();

  const handleClear = () => {
    clearItems();
    toast({
      position: 'top',
      title: 'Items have been removed from the order.',
      description: '',
      status: 'info',
      duration: 2000,
      isClosable: true,
    });
  };
  const segregateItemsByWashType = () => {
    return order.items.reduce((acc, item) => {
      if (!acc[item.washType]) {
        acc[item.washType] = [];
      }
      acc[item.washType].push(item);
      return acc;
    }, {});
  };
  const segregateItems = segregateItemsByWashType();

  return (
    <Stack align="center" gap={6}>
      <Text fontWeight={600} fontSize="1.5rem">
        Items Added
      </Text>
      <Stack
        px={{ base: '1rem', lg: '2rem' }}
        py="1rem"
        borderRadius="0.6rem"
        w={{ base: '22rem', lg: '25rem' }}
        border="2px solid gray"
        boxShadow="none"
      >
        <Accordion
          allowMultiple
          defaultIndex={Object.keys(segregateItems).map((_, i) => i)}
        >
          {Object.keys(segregateItems).map((washType) => (
            <AccordionItem key={washType} border="none" my={5}>
              <AccordionButton
                justifyContent="space-between"
                color="#584BAC"
                fontSize="1.2rem"
                fontWeight={600}
                borderRadius="0.6rem"
                p={0}
                px={3}
                _expanded={{ bg: '#E2E2E2' }}
              >
                {/* Wash types are launderer-defined free text — show verbatim. */}
                <span>{washType}</span>
                <AccordionIcon />
              </AccordionButton>
              <AccordionPanel>
                {segregateItems[washType].map((item, index) => (
                  <HStack key={index} mb={1} justify="space-between">
                    <Text>
                      <span style={{ fontWeight: '600' }}>
                        {item.quantity}x
                      </span>{' '}
                      {item.name}
                    </Text>
                    <HStack gap={0}>
                      <LuIndianRupee color="#584BAC" />
                      <Text color="#584BAC" fontWeight={600}>
                        {item.quantity * item.pricePerItem}
                      </Text>
                    </HStack>
                  </HStack>
                ))}
              </AccordionPanel>
            </AccordionItem>
          ))}
        </Accordion>
        <HStack justify="space-between" fontWeight={600} fontSize="1.2rem">
          <Text>Total:</Text>
          <HStack gap={0}>
            <LuIndianRupee color="#584BAC" />
            <Text color="#584BAC">{order.orderTotal}</Text>
          </HStack>
        </HStack>
      </Stack>
      <Button
        color="#FFFFFF"
        bg="#584BAC"
        _hover={{ bg: '#473A93' }}
        onClick={handleClear}
      >
        Clear Items
      </Button>
    </Stack>
  );
}

export default OrderItemsAccordion;
