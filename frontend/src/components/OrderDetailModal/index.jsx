import {
  Box,
  Button,
  Divider,
  Flex,
  Grid,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  SimpleGrid,
  Table,
  Tag,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr,
} from '@chakra-ui/react';
import React from 'react';
import PropTypes from 'prop-types';
import {
  MdOutlineLocalShipping,
  MdOutlineStorefront,
  MdPersonOutline,
} from 'react-icons/md';
import {
  formatCurrency,
  formatDate,
  orderStatus,
  paidStatus,
  shortOrderRef,
} from '../../utils/format';
import ItemTracker from '../ItemTracker';
import OrderTimeline from '../OrderTimeline';

const BRAND = '#584BAC';

// A titled block. Every part of the modal is one of these, so the eye learns
// the shape once instead of parsing a new layout per section.
function Section({ title, hint, children }) {
  return (
    <Box
      border="1px solid"
      borderColor="gray.200"
      borderRadius="0.75rem"
      p={{ base: '0.9rem', md: '1.1rem' }}
      bg="white"
    >
      <Text
        fontSize="0.7rem"
        fontWeight={700}
        letterSpacing="0.08em"
        textTransform="uppercase"
        color="gray.500"
      >
        {title}
      </Text>
      {hint && (
        <Text fontSize="sm" color="gray.500" mt="0.15rem">
          {hint}
        </Text>
      )}
      <Box mt="0.75rem">{children}</Box>
    </Box>
  );
}

Section.propTypes = {
  title: PropTypes.string.isRequired,
  hint: PropTypes.string,
  children: PropTypes.node.isRequired,
};
Section.defaultProps = { hint: null };

function Field({ label, value }) {
  return (
    <Box minW={0}>
      <Text fontSize="xs" color="gray.500">
        {label}
      </Text>
      <Text fontWeight={500} wordBreak="break-word">
        {value || '—'}
      </Text>
    </Box>
  );
}

Field.propTypes = { label: PropTypes.string.isRequired, value: PropTypes.node };
Field.defaultProps = { value: null };

// One leg of the journey: when, and where.
function Leg({ icon, title, date, time, address }) {
  return (
    <Box
      bg="gray.50"
      borderRadius="0.6rem"
      p="0.85rem 1rem"
      border="1px solid"
      borderColor="gray.100"
    >
      <Flex align="center" gap={2} color={BRAND} mb="0.4rem">
        <Box as={icon} size={20} />
        <Text fontWeight={700} fontSize="sm">
          {title}
        </Text>
      </Flex>
      <Text fontWeight={600}>{formatDate(date)}</Text>
      <Text fontSize="sm" color="gray.600">
        {time || '—'}
      </Text>
      <Text fontSize="sm" color="gray.500" mt="0.35rem">
        {address || '—'}
      </Text>
    </Box>
  );
}

Leg.propTypes = {
  icon: PropTypes.elementType.isRequired,
  title: PropTypes.string.isRequired,
  date: PropTypes.string,
  time: PropTypes.string,
  address: PropTypes.string,
};
Leg.defaultProps = { date: '', time: '', address: '' };

// What was charged, line by line, ending in the total. Lines the order does
// not have (no coupon, no express, no tax) are left out rather than shown as
// zero, so the bill only says what actually applied.
function Bill({ order }) {
  const extras = [
    order.expressCharge > 0 && ['Express service', order.expressCharge],
    order.discount > 0 && [
      order.couponCode ? `Coupon (${order.couponCode})` : 'Discount',
      -order.discount,
    ],
    order.tax > 0 && ['Tax', order.tax],
  ].filter(Boolean);

  return (
    <Box overflowX="auto">
      <Table size="sm" variant="simple">
        <Thead>
          <Tr>
            <Th px={0}>Item</Th>
            <Th isNumeric>Qty</Th>
            <Th isNumeric>Price</Th>
            <Th isNumeric pr={0}>
              Amount
            </Th>
          </Tr>
        </Thead>
        <Tbody>
          {(order.items || []).map((item) => (
            <Tr key={item._id || `${item.name}-${item.washType}`}>
              <Td px={0}>
                <Text fontWeight={500}>{item.name}</Text>
                <Text fontSize="xs" color="gray.500">
                  {item.washType}
                </Text>
              </Td>
              <Td isNumeric>{item.quantity}</Td>
              <Td isNumeric>{formatCurrency(item.pricePerItem)}</Td>
              <Td isNumeric pr={0}>
                {formatCurrency(item.quantity * item.pricePerItem)}
              </Td>
            </Tr>
          ))}
          {extras.map(([label, amount]) => (
            <Tr key={label}>
              <Td px={0} colSpan={3} color="gray.600">
                {label}
              </Td>
              <Td isNumeric pr={0} color={amount < 0 ? 'green.600' : undefined}>
                {amount < 0 ? '−' : ''}
                {formatCurrency(Math.abs(amount))}
              </Td>
            </Tr>
          ))}
          <Tr>
            <Td px={0} colSpan={3} fontWeight={700} fontSize="md">
              Total
            </Td>
            <Td isNumeric pr={0} fontWeight={700} fontSize="md" color={BRAND}>
              {formatCurrency(order.orderTotal)}
            </Td>
          </Tr>
        </Tbody>
      </Table>
    </Box>
  );
}

Bill.propTypes = {
  order: PropTypes.shape({
    items: PropTypes.arrayOf(PropTypes.shape({})),
    expressCharge: PropTypes.number,
    discount: PropTypes.number,
    couponCode: PropTypes.string,
    tax: PropTypes.number,
    orderTotal: PropTypes.number,
  }).isRequired,
};

// The single "view order" modal, used by both the student and the launderer.
// The two used to carry ~400 lines of near-identical markup each; what differs
// between them is only who the other party is, which actions are offered, and
// whether item stages are editable — all of which come in as props.
function OrderDetailModal({
  isOpen,
  onClose,
  order,
  partyTitle,
  party,
  actions,
  trackerProps,
  trackerHint,
}) {
  if (!order) return null;
  const status = orderStatus(order);
  const paid = paidStatus(order);
  const selfDropoff = order.fulfilmentMode === 'self_dropoff';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="3xl"
      isCentered
      scrollBehavior="inside"
    >
      <ModalOverlay bg="blackAlpha.600" backdropFilter="blur(2px)" />
      <ModalContent
        mx={{ base: 2, md: 0 }}
        borderRadius="1rem"
        overflow="hidden"
        bg="gray.50"
      >
        <ModalHeader bg="white" borderBottom="1px solid" borderColor="gray.200">
          <Flex align="center" gap={3} wrap="wrap" pr="2rem">
            <Box>
              <Text
                fontSize="xl"
                fontWeight={800}
                lineHeight="short"
                title={order._id}
              >
                Order {shortOrderRef(order._id)}
              </Text>
              {order.createdAt && (
                <Text fontSize="sm" fontWeight={400} color="gray.500">
                  Placed {formatDate(order.createdAt)}
                </Text>
              )}
            </Box>
            <Flex gap={2} ml={{ md: 'auto' }}>
              <Tag size="md" colorScheme={status.scheme} borderRadius="full">
                {status.label}
              </Tag>
              <Tag size="md" colorScheme={paid.scheme} borderRadius="full">
                {paid.label}
              </Tag>
            </Flex>
          </Flex>
        </ModalHeader>
        <ModalCloseButton />

        <ModalBody py="1.25rem">
          <Grid gap={4}>
            {actions && (
              <Flex
                align="center"
                gap={3}
                wrap="wrap"
                bg="purple.50"
                border="1px solid"
                borderColor="purple.100"
                borderRadius="0.75rem"
                p="0.75rem 1rem"
              >
                <Text fontSize="sm" fontWeight={600} color={BRAND}>
                  Next step
                </Text>
                <Flex gap={2} wrap="wrap" ml={{ md: 'auto' }}>
                  {actions}
                </Flex>
              </Flex>
            )}

            <Section title="Progress">
              <OrderTimeline order={order} />
            </Section>

            <Section title="Items" hint={trackerHint}>
              <ItemTracker
                items={order.items}
                emptyHint="This order has no items listed."
                editable={trackerProps.editable}
                disabled={trackerProps.disabled}
                isPending={trackerProps.isPending}
                onStageChange={trackerProps.onStageChange}
              />
            </Section>

            <Section title="Schedule">
              <SimpleGrid columns={{ base: 1, sm: 2 }} gap={3}>
                <Leg
                  icon={
                    selfDropoff ? MdOutlineStorefront : MdOutlineLocalShipping
                  }
                  title={selfDropoff ? 'Drop-off' : 'Pickup'}
                  date={order.pickupDate}
                  time={order.pickupTime}
                  address={order.pickupAddress}
                />
                <Leg
                  icon={
                    selfDropoff ? MdOutlineStorefront : MdOutlineLocalShipping
                  }
                  title={selfDropoff ? 'Collect' : 'Delivery'}
                  date={order.deliveryDate}
                  time={order.deliveryTime}
                  address={order.deliveryAddress}
                />
              </SimpleGrid>
              <Text fontSize="xs" color="gray.500" mt="0.6rem">
                {selfDropoff
                  ? 'Self drop-off — the student brings and collects the laundry.'
                  : 'Home pickup and delivery.'}
              </Text>
            </Section>

            {party && (
              <Section title={partyTitle}>
                <Flex align="center" gap={3} mb="0.75rem">
                  <Flex
                    w="2.4rem"
                    h="2.4rem"
                    borderRadius="full"
                    bg="purple.50"
                    color={BRAND}
                    align="center"
                    justify="center"
                  >
                    <Box as={MdPersonOutline} size={22} />
                  </Flex>
                  <Text fontWeight={700}>{party.name || 'Unknown'}</Text>
                </Flex>
                <SimpleGrid columns={{ base: 1, sm: 3 }} gap={3}>
                  <Field label="Phone" value={party.phone} />
                  {party.hostel !== undefined && (
                    <Field label="Hostel" value={party.hostel} />
                  )}
                  {party.room !== undefined && (
                    <Field label="Room" value={party.room} />
                  )}
                </SimpleGrid>
              </Section>
            )}

            <Section title="Bill">
              <Bill order={order} />
            </Section>
          </Grid>
        </ModalBody>

        <Divider />
        <ModalFooter bg="white" gap={2}>
          <Button
            bg={BRAND}
            color="white"
            _hover={{ bg: '#473a93' }}
            onClick={onClose}
          >
            Close
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

OrderDetailModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  order: PropTypes.shape({
    _id: PropTypes.string,
    createdAt: PropTypes.string,
    fulfilmentMode: PropTypes.string,
    pickupDate: PropTypes.string,
    pickupTime: PropTypes.string,
    pickupAddress: PropTypes.string,
    deliveryDate: PropTypes.string,
    deliveryTime: PropTypes.string,
    deliveryAddress: PropTypes.string,
    items: PropTypes.arrayOf(PropTypes.shape({})),
  }),
  partyTitle: PropTypes.string,
  party: PropTypes.shape({
    name: PropTypes.string,
    phone: PropTypes.string,
    hostel: PropTypes.string,
    room: PropTypes.string,
  }),
  actions: PropTypes.node,
  trackerProps: PropTypes.shape({
    editable: PropTypes.bool,
    disabled: PropTypes.bool,
    isPending: PropTypes.func,
    onStageChange: PropTypes.func,
  }),
  trackerHint: PropTypes.string,
};

OrderDetailModal.defaultProps = {
  order: null,
  partyTitle: 'Contact',
  party: null,
  actions: null,
  trackerProps: {},
  trackerHint: null,
};

export default OrderDetailModal;
