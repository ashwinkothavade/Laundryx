import {
  Flex,
  Stack,
  Wrap,
  Accordion,
  AccordionButton,
  AccordionIcon,
  AccordionItem,
  AccordionPanel,
  Alert,
  AlertIcon,
  Box,
  Button,
  Center,
  Checkbox,
  CheckboxGroup,
  Divider,
  Grid,
  GridItem,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Spinner,
  Switch,
  Table,
  Tag,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr,
  VStack,
  useDisclosure,
  useToast,
} from '@chakra-ui/react';
import React, { useEffect, useState } from 'react';
import moment from 'moment';
import useAuthStore from '../Store/AuthStore';
import {
  getAllOrders,
  postNotif,
  updateAcceptedStatus,
  updateDeliveryStatus,
  updateItemStage,
} from '../../utils/apis';
import {
  formatCurrency,
  formatDate,
  orderStatus,
  paidStatus,
  shortOrderRef,
} from '../../utils/format';
import { getApiErrorMessage } from '../../utils/errors';
import EmptyState from '../EmptyState';
import ItemTracker from '../ItemTracker';
import { useAsyncAction } from '../../hooks/useAsyncAction';

function LaundererOrdersDetail() {
  const [orders, setOrders] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [selectedFilters, setSelectedFilters] = useState(['all']);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const toast = useToast();
  const { run, isPending, busy } = useAsyncAction();
  const { userName } = useAuthStore((state) => ({
    userName: state.userName,
  }));
  const handleToast = (title, description, status) => {
    toast({
      position: 'top',
      title,
      description,
      status,
      duration: 5000,
      isClosable: true,
    });
  };

  // Move one line of the open order to a new stage. The server returns the
  // whole order, so the modal and the row behind it are both refreshed from
  // the same response rather than from a guess about what changed.
  const changeItemStage = (item, stage, key) =>
    run(key, async () => {
      try {
        const res = await updateItemStage(selectedOrder._id, item._id, stage);
        const updated = res.data.order;
        setSelectedOrder((prev) =>
          prev && prev._id === updated._id
            ? { ...prev, items: updated.items }
            : prev
        );
        setOrders((prev) =>
          prev.map((o) =>
            o._id === updated._id ? { ...o, items: updated.items } : o
          )
        );
      } catch (err) {
        handleToast(
          'Could not update the item',
          getApiErrorMessage(err),
          'error'
        );
      }
    });

  useEffect(() => {
    const getOrders = async () => {
      try {
        const response = await getAllOrders();
        setOrders(response.data.orders);
        setLoading(false);
      } catch (err) {
        setError(err.message);
        setLoading(false);
      }
    };
    getOrders();
  }, []);

  const handleCardClick = (order) => {
    setSelectedOrder(order);
    onOpen();
  };

  const handleFilterChange = (value) => {
    if (value === 'all') {
      setSelectedFilters(['all']);
    } else {
      setSelectedFilters((prev) => {
        const newFilters = prev.includes(value)
          ? prev.filter((f) => f !== value)
          : [...prev.filter((f) => f !== 'all'), value];
        return newFilters.length === 0 ? ['all'] : newFilters;
      });
    }
  };

  const handleUpdateAcceptedStatus = async (order_id) => {
    try {
      const response = await updateAcceptedStatus(order_id);

      if (response.status === 200) {
        const notification = {
          launderer: userName,
          message: `Your order with Order ID: ${order_id} has been accepted.`,
          student: '', // need to query the student username from the order_id
          orderId: order_id,
        };
        const notifResponse = await postNotif(notification);

        if (notifResponse.status !== 500) {
          console.log(notifResponse);
        }
        setOrders((prevOrders) => {
          return prevOrders.map((order) => {
            if (order._id === order_id) {
              return { ...order, acceptedStatus: true };
            }
            return order;
          });
        });
        onClose();
      }
    } catch (err) {
      handleToast('Some Error Occurred', err.message, 'error');
    }
  };

  const handleUpdateDeliveredStatus = async (order_id) => {
    try {
      const response = await updateDeliveryStatus(order_id);

      if (response.status === 200) {
        const notification = {
          launderer: userName,
          message: `Your order with Order ID: ${order_id} has been delivered.`,
          student: '', // need to query the student username from the order_id
          orderId: order_id,
        };
        const notifResponse = await postNotif(notification);

        if (notifResponse.status !== 500) {
          console.log(notifResponse);
        }
        setOrders((prevOrders) => {
          return prevOrders.map((order) => {
            if (order._id === order_id) {
              return { ...order, deliveredStatus: true };
            }
            return order;
          });
        });
        onClose();
      }
    } catch (err) {
      handleToast('Some Error Occurred', err.message, 'error');
    }
  };

  // Home-pickup orders scheduled for collection today that aren't picked up yet.
  const todaysPickups = orders.filter(
    (order) =>
      order.fulfilmentMode !== 'self_dropoff' &&
      order.acceptedStatus &&
      !order.pickUpStatus &&
      order.pickupDate === moment().format('ddd, D MMM YYYY')
  );

  const filteredOrders = orders.filter((order) => {
    if (selectedFilters.includes('all')) return true;

    return selectedFilters.every((value) => {
      if (value === 'accepted') return order.acceptedStatus;
      if (value === 'pickedUp') return order.pickUpStatus;
      if (value === 'delivered') return order.deliveredStatus;
      if (value === 'paid') return order.paid;
      return true;
    });
  });

  if (loading) {
    return (
      <Center>
        <Spinner size="xl" />
      </Center>
    );
  }

  if (error) {
    return handleToast('Error', 'Please Login again', 'error');
  }

  return (
    <VStack align="start" gap={{ base: 8, md: 12 }} w="100%" minW={0}>
      <Text fontSize={{ base: '1.5rem', md: '2rem' }} fontWeight="bold">
        Order Details:
      </Text>
      {todaysPickups.length > 0 && (
        <Alert status="info" borderRadius="md" w="auto">
          <AlertIcon />
          You have {todaysPickups.length} home pickup
          {todaysPickups.length > 1 ? 's' : ''} to collect today.
        </Alert>
      )}
      <CheckboxGroup>
        {/* Wraps instead of scrolling sideways — a filter off the edge of
            a phone is a filter nobody knows is there. */}
        <Wrap spacing={{ base: 4, md: 8 }} shouldWrapChildren>
          <Checkbox
            isChecked={selectedFilters.includes('all')}
            onChange={() => handleFilterChange('all')}
          >
            All
          </Checkbox>
          <Checkbox
            isChecked={selectedFilters.includes('accepted')}
            onChange={() => handleFilterChange('accepted')}
          >
            Accepted
          </Checkbox>
          <Checkbox
            isChecked={selectedFilters.includes('pickedUp')}
            onChange={() => handleFilterChange('pickedUp')}
          >
            Picked Up
          </Checkbox>
          <Checkbox
            isChecked={selectedFilters.includes('delivered')}
            onChange={() => handleFilterChange('delivered')}
          >
            Delivered
          </Checkbox>
          <Checkbox
            onChange={() => handleFilterChange('paid')}
            isChecked={selectedFilters.includes('paid')}
          >
            Paid
          </Checkbox>
        </Wrap>
      </CheckboxGroup>
      {/* Eight columns will not fit a phone, so below md the same orders
          render as cards. */}
      <Box
        w="100%"
        maxW="100%"
        overflowX="auto"
        display={{ base: 'none', md: 'block' }}
      >
        <Box maxH="70vh" overflowY="auto">
          <Table variant="simple">
            <Thead>
              <Tr>
                <Th>Order</Th>
                <Th isNumeric>Total</Th>
                <Th>Customer</Th>
                <Th>Hostel</Th>
                <Th>Delivery</Th>
                <Th>Status</Th>
                <Th>Payment</Th>
              </Tr>
            </Thead>
            <Tbody>
              {filteredOrders.map((order) => (
                <Tr key={order._id}>
                  <Td
                    fontFamily="mono"
                    fontSize="sm"
                    title={order._id}
                    whiteSpace="nowrap"
                  >
                    {shortOrderRef(order._id)}
                  </Td>
                  <Td isNumeric whiteSpace="nowrap">
                    {formatCurrency(order.orderTotal)}
                  </Td>
                  <Td>{order.user?.username}</Td>
                  <Td>{order.user?.hostel}</Td>
                  <Td whiteSpace="nowrap">{formatDate(order.deliveryDate)}</Td>
                  <Td>
                    <Tag size="sm" colorScheme={orderStatus(order).scheme}>
                      {orderStatus(order).label}
                    </Tag>
                  </Td>
                  <Td>
                    <Tag size="sm" colorScheme={paidStatus(order).scheme}>
                      {paidStatus(order).label}
                    </Tag>
                  </Td>
                  <Td textAlign="right">
                    <Button
                      color="#ce1567"
                      onClick={() => handleCardClick(order)}
                    >
                      View Details
                    </Button>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Box>
      </Box>

      <Stack
        display={{ base: 'flex', md: 'none' }}
        w="100%"
        gap={3}
        align="stretch"
      >
        {filteredOrders.map((order) => (
          <Box
            key={order._id}
            border="1px solid"
            borderColor="gray.200"
            borderRadius="0.75rem"
            p="1rem"
            bg="white"
            boxShadow="0px 2px 6px rgba(0,0,0,0.04)"
          >
            <Flex justify="space-between" align="center" gap={2} mb="0.5rem">
              <Text fontFamily="mono" fontSize="sm" color="gray.600">
                {shortOrderRef(order._id)}
              </Text>
              <Text fontWeight={700} fontSize="1.05rem">
                {formatCurrency(order.orderTotal)}
              </Text>
            </Flex>
            <Text fontSize="sm" color="gray.700" mb="0.35rem">
              {order.user?.username}
              {order.user?.hostel ? ` · ${order.user.hostel}` : ''}
            </Text>
            <Wrap spacing={2} mb="0.6rem" shouldWrapChildren>
              <Tag size="sm" colorScheme={orderStatus(order).scheme}>
                {orderStatus(order).label}
              </Tag>
              <Tag size="sm" colorScheme={paidStatus(order).scheme}>
                {paidStatus(order).label}
              </Tag>
            </Wrap>
            <Text fontSize="sm" color="gray.500" mb="0.75rem">
              Deliver by {formatDate(order.deliveryDate)}
            </Text>
            <Button
              w="100%"
              color="#ce1567"
              onClick={() => handleCardClick(order)}
            >
              View Details
            </Button>
          </Box>
        ))}
      </Stack>

      <Box w="100%">
        <Box>
          {orders.length === 0 && (
            <EmptyState
              title="No orders yet"
              description="Orders customers place with you will appear here."
            />
          )}
          {orders.length > 0 && filteredOrders.length === 0 && (
            <EmptyState
              title="No orders match these filters"
              description="Clear a filter above to see the rest of your orders."
            />
          )}
        </Box>
      </Box>
      {/* Order Details Modal */}
      {selectedOrder && (
        <Modal isOpen={isOpen} onClose={onClose}>
          <ModalOverlay />
          <ModalContent
            width="90%"
            border="2px solid #ce1567"
            borderRadius="0.5rem"
          >
            <ModalHeader />
            <ModalCloseButton />
            <ModalBody>
              <Text fontSize="xl" fontWeight="bold">
                Order ID: {selectedOrder._id}
              </Text>
              <Divider my={2} />
              <Text fontSize="lg" fontWeight="bold" color="purple.500">
                Item tracking:
              </Text>
              <Text fontSize="sm" color="gray.500" mb={2}>
                {selectedOrder.acceptedStatus
                  ? 'What you set here is what the customer sees.'
                  : 'Accept the order before tracking its items.'}
              </Text>
              <ItemTracker
                items={selectedOrder.items}
                editable
                disabled={!selectedOrder.acceptedStatus || busy}
                isPending={isPending}
                onStageChange={changeItemStage}
              />
              <Divider my={2} />
              <Text fontSize="lg" fontWeight="bold" color="purple.500">
                Customer Details:
              </Text>
              <Divider my={2} />
              <Grid
                templateColumns={{ base: '1fr', sm: 'repeat(2, 1fr)' }}
                gap={2}
              >
                <GridItem>
                  <Text>
                    <strong>Customer Username:</strong>{' '}
                    {selectedOrder.user.username}
                  </Text>
                </GridItem>
                <GridItem>
                  <Text>
                    <strong>Contact No.:</strong>{' '}
                    {selectedOrder.user.phone_number}
                  </Text>
                </GridItem>
                <GridItem>
                  <Text>
                    <strong>Hostel:</strong> {selectedOrder.user.hostel}
                  </Text>
                </GridItem>
                <GridItem>
                  <Text>
                    <strong>Room No.:</strong> {selectedOrder.user.room_number}
                  </Text>
                </GridItem>
              </Grid>
              <Divider my={2} />
              <Text fontSize="lg" fontWeight="bold" color="orange.500">
                Order Details:
              </Text>
              <Divider my={2} />
              <Grid
                templateColumns={{ base: '1fr', sm: 'repeat(2, 1fr)' }}
                gap={2}
              >
                <GridItem>
                  <Text>
                    <strong>Pickup Address:</strong>{' '}
                    {selectedOrder.pickupAddress}
                  </Text>
                </GridItem>
                <GridItem>
                  <Text>
                    <strong>Delivery Address:</strong>{' '}
                    {selectedOrder.deliveryAddress}
                  </Text>
                </GridItem>
                <GridItem>
                  <Text>
                    <strong>Pickup Date:</strong>{' '}
                    {formatDate(selectedOrder.pickupDate)}
                  </Text>
                </GridItem>
                <GridItem>
                  <Text>
                    <strong>Pickup Time:</strong> {selectedOrder.pickupTime}
                  </Text>
                </GridItem>
                <GridItem>
                  <Text>
                    <strong>Delivery Date:</strong>{' '}
                    {formatDate(selectedOrder.deliveryDate)}
                  </Text>
                </GridItem>
                <GridItem>
                  <Text>
                    <strong>Delivery Time:</strong> {selectedOrder.deliveryTime}
                  </Text>
                </GridItem>
                <GridItem>
                  <Text>
                    <strong>Handover:</strong>{' '}
                    {selectedOrder.fulfilmentMode === 'self_dropoff'
                      ? 'Self drop-off'
                      : 'Home pickup'}
                  </Text>
                </GridItem>
              </Grid>
              <Divider my={2} />
              <Grid
                templateColumns={{ base: '1fr', sm: 'repeat(2, 1fr)' }}
                gap={4}
                my={4}
              >
                <GridItem>
                  <Text>
                    <strong>Accepted Status:</strong>
                  </Text>
                  <Tag
                    size="lg"
                    colorScheme={selectedOrder.acceptedStatus ? 'green' : 'red'}
                  >
                    {selectedOrder.acceptedStatus ? 'Accepted' : 'Not Accepted'}
                  </Tag>
                  <Switch
                    size="md"
                    ml={2}
                    colorScheme="green"
                    display={selectedOrder.acceptedStatus ? 'none' : ''}
                    isDisabled={busy}
                    onChange={() =>
                      run('accept', () =>
                        handleUpdateAcceptedStatus(selectedOrder._id)
                      )
                    }
                  />
                  {isPending('accept') ? <Spinner size="sm" ml={2} /> : null}
                </GridItem>
                <GridItem>
                  <Text>
                    <strong>Delivery Status:</strong>
                  </Text>
                  <Tag
                    size="lg"
                    colorScheme={
                      selectedOrder.deliveredStatus ? 'green' : 'red'
                    }
                  >
                    {selectedOrder.deliveredStatus
                      ? 'Delivered'
                      : 'Not Delivered'}
                  </Tag>
                  <Switch
                    size="md"
                    ml={2}
                    colorScheme="green"
                    display={
                      !selectedOrder.pickUpStatus ||
                      !selectedOrder.acceptedStatus ||
                      selectedOrder.deliveredStatus
                        ? 'none'
                        : ''
                    }
                    isDisabled={busy}
                    onChange={() =>
                      run('deliver', () =>
                        handleUpdateDeliveredStatus(selectedOrder._id)
                      )
                    }
                  />
                  {isPending('deliver') ? <Spinner size="sm" ml={2} /> : null}
                </GridItem>
                <GridItem>
                  <Text>
                    <strong>Pickup Status:</strong>
                  </Text>
                  <Tag
                    size="lg"
                    colorScheme={selectedOrder.pickUpStatus ? 'green' : 'red'}
                  >
                    {selectedOrder.pickUpStatus ? 'Picked Up' : 'Not Picked Up'}
                  </Tag>
                </GridItem>
                <GridItem>
                  <Text>
                    <strong>Payment Status:</strong>
                  </Text>
                  <Tag
                    size="lg"
                    colorScheme={selectedOrder.paid ? 'green' : 'red'}
                  >
                    {selectedOrder.paid ? 'Paid' : 'Pending'}
                  </Tag>
                </GridItem>
              </Grid>
              <Divider my={2} />
              <Text fontSize="lg">
                <strong>Order Total: </strong>₹{selectedOrder.orderTotal}
              </Text>
              <Divider my={2} />
              <Text fontSize="lg" fontWeight="bold">
                Items:
              </Text>

              <Accordion allowToggle>
                {[
                  ...new Set(selectedOrder.items.map((item) => item.washType)),
                ].map((washType) => {
                  const itemsByWashType = selectedOrder.items.filter(
                    (item) => item.washType === washType
                  );

                  if (itemsByWashType.length === 0) {
                    return null;
                  }

                  return (
                    <AccordionItem key={washType}>
                      <AccordionButton>
                        <Box
                          flex="1"
                          textAlign="left"
                          fontSize="lg"
                          fontWeight="bold"
                          color="purple.500"
                        >
                          {washType}
                        </Box>
                        <AccordionIcon />
                      </AccordionButton>
                      <AccordionPanel pb={4}>
                        <Table
                          variant="simple"
                          sx={{
                            th: { padding: '8px', textAlign: 'center' },
                            td: { padding: '8px', textAlign: 'center' },
                          }}
                        >
                          <Thead>
                            <Tr>
                              <Th>Name</Th>
                              <Th>Quantity</Th>
                              <Th>Price per Item</Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {itemsByWashType.map((item, index) => (
                              <Tr key={index}>
                                <Td>{item.name}</Td>
                                <Td>{item.quantity}</Td>
                                <Td>${item.pricePerItem}</Td>
                              </Tr>
                            ))}
                          </Tbody>
                        </Table>
                      </AccordionPanel>
                    </AccordionItem>
                  );
                })}
              </Accordion>
              <Divider my={2} />
            </ModalBody>
            <ModalFooter>
              <Button
                bg="#ce1567"
                color="#ffffff"
                _hover={{ bg: '#bf0055' }}
                mr={3}
                onClick={onClose}
              >
                Close
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
      )}
    </VStack>
  );
}

export default LaundererOrdersDetail;
