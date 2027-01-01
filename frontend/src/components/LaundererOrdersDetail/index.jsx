import {
  AlertDialog,
  AlertDialogBody,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogOverlay,
  Flex,
  Stack,
  Wrap,
  Alert,
  AlertIcon,
  Box,
  Button,
  Center,
  Checkbox,
  CheckboxGroup,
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
import React, { useEffect, useRef, useState } from 'react';
import moment from 'moment';
import Loader from '../Loader';
import PageTitle from '../PageTitle';
import ClientPager, { paginate } from '../ClientPager';
import useAuthStore from '../Store/AuthStore';
import {
  getAllOrders,
  postNotif,
  rejectOrder,
  updateAcceptedStatus,
  updateDeliveryStatus,
  updateItemStage,
} from '../../utils/apis';
import {
  formatCurrency,
  formatDate,
  isClosedOrder,
  orderStatus,
  shortOrderRef,
} from '../../utils/format';
import { getApiErrorMessage } from '../../utils/errors';
import EmptyState from '../EmptyState';
import OrderDetailModal from '../OrderDetailModal';
import { useAsyncAction } from '../../hooks/useAsyncAction';

function LaundererOrdersDetail() {
  const [orders, setOrders] = useState([]);
  const [page, setPage] = useState(1);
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
        setError(getApiErrorMessage(err, 'Could not load your orders.'));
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
    setPage(1);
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
          message: `Your order ${shortOrderRef(order_id)} has been accepted.`,
          student: '', // need to query the student username from the order_id
          orderId: order_id,
        };
        setOrders((prevOrders) => {
          return prevOrders.map((order) => {
            if (order._id === order_id) {
              return { ...order, acceptedStatus: true };
            }
            return order;
          });
        });
        onClose();
        // After the local update: a notification failure must not leave the
        // order looking unchanged with the modal still open.
        try {
          await postNotif(notification);
        } catch (err) {
          // Best-effort: the status change is already saved.
        }
      }
    } catch (err) {
      handleToast('Some Error Occurred', getApiErrorMessage(err), 'error');
    }
  };

  const [orderToReject, setOrderToReject] = useState(null);
  const confirmReject = useDisclosure();
  const keepOrderRef = useRef(null);

  const handleRejectOrder = async (order_id) => {
    try {
      const response = await rejectOrder(order_id);
      if (response.status === 201) {
        const notification = {
          launderer: userName,
          message: `Your order ${shortOrderRef(order_id)} has been rejected.`,
          student: '', // the server resolves the student from the order
          orderId: order_id,
        };
        setOrders((prevOrders) =>
          prevOrders.map((order) =>
            order._id === order_id
              ? { ...order, acceptedStatus: false, status: 'rejected' }
              : order
          )
        );
        onClose();
        try {
          await postNotif(notification);
        } catch (err) {
          // Best-effort: the status change is already saved.
        }
      }
    } catch (err) {
      handleToast(
        'Could not reject the order',
        getApiErrorMessage(err),
        'error'
      );
    }
  };

  const handleUpdateDeliveredStatus = async (order_id) => {
    try {
      const response = await updateDeliveryStatus(order_id);

      if (response.status === 200) {
        const notification = {
          launderer: userName,
          message: `Your order ${shortOrderRef(order_id)} has been delivered.`,
          student: '', // need to query the student username from the order_id
          orderId: order_id,
        };
        setOrders((prevOrders) => {
          return prevOrders.map((order) => {
            if (order._id === order_id) {
              return { ...order, deliveredStatus: true };
            }
            return order;
          });
        });
        onClose();
        // After the local update: a notification failure must not leave the
        // order looking unchanged with the modal still open.
        try {
          await postNotif(notification);
        } catch (err) {
          // Best-effort: the status change is already saved.
        }
      }
    } catch (err) {
      handleToast('Some Error Occurred', getApiErrorMessage(err), 'error');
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
      return true;
    });
  });

  const paged = paginate(filteredOrders, page);

  if (loading) {
    return (
      <Center>
        <Loader />
      </Center>
    );
  }

  if (error) {
    return (
      <VStack align="start" gap={8} w="100%" minW={0}>
        <PageTitle>Orders</PageTitle>
        <EmptyState title="Could not load your orders" description={error} />
      </VStack>
    );
  }

  return (
    <VStack align="start" gap={{ base: 8, md: 12 }} w="100%" minW={0}>
      <PageTitle>Orders</PageTitle>
      {todaysPickups.length > 0 && (
        <Alert status="info" borderRadius="0.6rem" w="auto">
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
        </Wrap>
      </CheckboxGroup>
      {/* Seven columns will not fit a phone, so below md the same orders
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
                <Th textAlign="right">Actions</Th>
              </Tr>
            </Thead>
            <Tbody>
              {paged.rows.map((order) => (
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
                  <Td textAlign="right">
                    <Button
                      colorScheme="gray"
                      color="#584BAC"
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
        {paged.rows.map((order) => (
          <Box
            key={order._id}
            border="1px solid"
            borderColor="gray.200"
            borderRadius="0.6rem"
            p="1rem"
            bg="white"
            boxShadow="none"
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
              {order.user?.hostel ? `, ${order.user.hostel}` : ''}
            </Text>
            <Wrap spacing={2} mb="0.6rem" shouldWrapChildren>
              <Tag size="sm" colorScheme={orderStatus(order).scheme}>
                {orderStatus(order).label}
              </Tag>
            </Wrap>
            <Text fontSize="sm" color="gray.500" mb="0.75rem">
              Deliver by {formatDate(order.deliveryDate)}
            </Text>
            <Button
              colorScheme="gray"
              w="100%"
              color="#584BAC"
              onClick={() => handleCardClick(order)}
            >
              View Details
            </Button>
          </Box>
        ))}
      </Stack>

      <ClientPager
        total={filteredOrders.length}
        page={paged.page}
        onChange={setPage}
      />

      <Box w="100%">
        <Box>
          {orders.length === 0 && (
            <EmptyState
              image="/assets/Wash.svg"
              title="No orders yet"
              description="Orders customers place with you will appear here."
            />
          )}
          {orders.length > 0 && filteredOrders.length === 0 && (
            <EmptyState
              image="/assets/Wash.svg"
              title="No orders match these filters"
              description="Clear a filter above to see the rest of your orders."
            />
          )}
        </Box>
      </Box>
      {/* Order Details Modal */}
      {selectedOrder && (
        <OrderDetailModal
          isOpen={isOpen}
          onClose={onClose}
          order={selectedOrder}
          partyTitle="Customer"
          party={{
            name: selectedOrder.user?.username,
            phone: selectedOrder.user?.phone_number,
            hostel: selectedOrder.user?.hostel,
            room: selectedOrder.user?.room_number,
          }}
          trackerHint={
            selectedOrder.acceptedStatus
              ? 'What you set here is what the customer sees.'
              : 'Accept the order before tracking its items.'
          }
          trackerProps={{
            editable: true,
            disabled:
              !selectedOrder.acceptedStatus ||
              isClosedOrder(selectedOrder) ||
              busy,
            isPending,
            onStageChange: changeItemStage,
          }}
          actions={
            // The OrderDetailModal draws a "Next step" box whenever it is
            // given anything, so an empty fragment produced an empty box on
            // delivered orders and on accepted ones awaiting pickup.
            selectedOrder.deliveredStatus ||
            isClosedOrder(selectedOrder) ? null : (
              <>
                {selectedOrder.acceptedStatus &&
                  !selectedOrder.pickUpStatus && (
                    <Text fontSize="sm" color="gray.600">
                      Waiting for the customer to confirm pickup.
                    </Text>
                  )}
                {!selectedOrder.acceptedStatus && (
                  <Button
                    size="sm"
                    colorScheme="purple"
                    isLoading={isPending('accept')}
                    isDisabled={busy}
                    onClick={() =>
                      run('accept', () =>
                        handleUpdateAcceptedStatus(selectedOrder._id)
                      )
                    }
                  >
                    Accept order
                  </Button>
                )}
                {!selectedOrder.pickUpStatus && !selectedOrder.paid && (
                  <Button
                    size="sm"
                    variant="outline"
                    colorScheme="red"
                    isDisabled={busy}
                    onClick={() => {
                      setOrderToReject(selectedOrder);
                      confirmReject.onOpen();
                    }}
                  >
                    Reject order
                  </Button>
                )}
                {selectedOrder.acceptedStatus &&
                  selectedOrder.pickUpStatus &&
                  !selectedOrder.deliveredStatus && (
                    <Button
                      size="sm"
                      colorScheme="green"
                      isLoading={isPending('deliver')}
                      isDisabled={busy}
                      onClick={() =>
                        run('deliver', () =>
                          handleUpdateDeliveredStatus(selectedOrder._id)
                        )
                      }
                    >
                      Mark delivered
                    </Button>
                  )}
              </>
            )
          }
        />
      )}

      <AlertDialog
        isOpen={confirmReject.isOpen}
        leastDestructiveRef={keepOrderRef}
        onClose={confirmReject.onClose}
        isCentered
      >
        <AlertDialogOverlay>
          <AlertDialogContent>
            <AlertDialogHeader fontSize="lg" fontWeight="bold">
              Reject order {shortOrderRef(orderToReject?._id)}?
            </AlertDialogHeader>
            <AlertDialogBody>
              The customer is told you will not do this order, and it cannot be
              reopened.
            </AlertDialogBody>
            <AlertDialogFooter gap={3}>
              <Button ref={keepOrderRef} onClick={confirmReject.onClose}>
                Keep order
              </Button>
              <Button
                colorScheme="red"
                isLoading={isPending('reject')}
                loadingText="Rejecting"
                onClick={() => {
                  const id = orderToReject?._id;
                  confirmReject.onClose();
                  setOrderToReject(null);
                  if (id) run('reject', () => handleRejectOrder(id));
                }}
              >
                Reject order
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </VStack>
  );
}

export default LaundererOrdersDetail;
