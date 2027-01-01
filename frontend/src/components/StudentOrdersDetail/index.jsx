import {
  Wrap,
  Box,
  Button,
  Center,
  Checkbox,
  CheckboxGroup,
  Flex,
  Stack,
  IconButton,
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
  AlertDialog,
  AlertDialogBody,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogOverlay,
  useToast,
} from '@chakra-ui/react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MdDelete } from 'react-icons/md';
import Loader from '../Loader';
import PageTitle from '../PageTitle';
import ClientPager, { paginate } from '../ClientPager';
import useAuthStore from '../Store/AuthStore';
import {
  cancelOrder,
  deleteOrder,
  getStudentOrders,
  makePayment,
  postNotif,
  updatePickupStatus,
  validatePayment,
} from '../../utils/apis';
import {
  formatCurrency,
  formatDate,
  isClosedOrder,
  orderStatus,
  paidStatus,
  shortOrderRef,
} from '../../utils/format';
import { getApiErrorMessage } from '../../utils/errors';
import { useAsyncAction } from '../../hooks/useAsyncAction';
import EmptyState from '../EmptyState';
import RateOrderModal from '../RateOrderModal';
import RescheduleModal from '../RescheduleModal';
import OrderDetailModal from '../OrderDetailModal';
import InvoiceModal from '../InvoiceModal';

function OrderDetail() {
  const [orders, setOrders] = useState([]);
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [selectedFilters, setSelectedFilters] = useState(['all']);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const rate = useDisclosure();
  const reschedule = useDisclosure();
  const invoice = useDisclosure();
  const [orderToRate, setOrderToRate] = useState(null);
  const [orderToReschedule, setOrderToReschedule] = useState(null);
  const [orderForInvoice, setOrderForInvoice] = useState(null);
  const [reviewedIds, setReviewedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // Razorpay's open() returns immediately, so the async-action guard alone
  // lets Pay be clicked again and stack a second checkout on the first.
  const [payingOrderId, setPayingOrderId] = useState(null);
  const toast = useToast();
  const { run, isPending, busy } = useAsyncAction();
  const { userName, userHostel } = useAuthStore((state) => ({
    userName: state.userName,
    userHostel: state.userHostel,
  }));
  const handleToast = (title, description, status) => {
    toast({
      position: 'top',
      title,
      description,
      status,
      duration: 1000,
      isClosable: true,
    });
  };

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await getStudentOrders();
      setOrders(response.data.orders);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load your orders.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleCardClick = (order) => {
    setSelectedOrder(order);
    onOpen();
  };

  const getTotalQuantity = (items) => {
    return items.reduce((total, item) => total + item.quantity, 0);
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

  const handlePayment = async (order) => {
    setPayingOrderId(order._id);
    try {
      // Send only which order is being paid for. The server reads the amount
      // from that order, so nothing here can change what is charged.
      const response = await makePayment({ orderId: order._id });
      const orderDetails = await response.data;

      const options = {
        key: import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount: orderDetails.amount,
        currency: 'INR',
        name: 'LaundriX',
        description: 'Order Payment',
        image: `${window.location.origin}/assets/favicon.svg`,
        order_id: orderDetails.id,
        async handler(resp) {
          try {
            // The server resolves which order this settles from the
            // signed razorpay_order_id; it does not take our word for it.
            await validatePayment(resp);
          } catch (err) {
            handleToast(
              'Payment Validation Failed',
              getApiErrorMessage(err),
              'error'
            );
            setPayingOrderId(null);
            return;
          }
          // The money has moved and the server has verified it; a failed
          // notification must not make that look like a failed payment.
          try {
            await postNotif({
              student: userName,
              launderer: order.launderer?.username,
              message: `Order Total of order ${order._id} of ${userName} paid successfully.`,
              orderId: '',
            });
          } catch (err) {
            // Best-effort: the launderer sees the paid order either way.
          }
          handleToast('Payment Successfully Done and Verified', '', 'success');
          setOrders((prevOrders) =>
            prevOrders.map((prevOrder) =>
              prevOrder._id === order._id
                ? { ...prevOrder, paid: true }
                : prevOrder
            )
          );
          // Refetch so the server's view wins over the optimistic flag; the
          // webhook is the source of truth for paid.
          try {
            const fresh = await getStudentOrders();
            setOrders(fresh.data.orders);
          } catch (err) {
            // Keep the optimistic flag; the next load corrects it.
          }
          setPayingOrderId(null);
        },
        modal: {
          ondismiss: () => setPayingOrderId(null),
        },
        theme: {
          color: '#584BAC',
        },
      };
      const rzp1 = new window.Razorpay(options);
      rzp1.on('payment.failed', (result) => {
        setPayingOrderId(null);
        handleToast(
          'Payment Failed',
          result.error?.description || 'Please try again.',
          'error'
        );
      });
      rzp1.open();
    } catch (err) {
      setPayingOrderId(null);
      handleToast('Payment Failed', getApiErrorMessage(err), 'error');
    }
  };

  const handleUpdatePickupStatus = async (order_id) => {
    try {
      const response = await updatePickupStatus(order_id);
      if (response.status === 200) {
        const notification = {
          student: userName,
          launderer: selectedOrder.launderer?.username,
          message: `Order ${order_id} of ${userName} of ${userHostel} picked up successfully.`,
          orderId: '',
        };
        setOrders((prevOrders) => {
          return prevOrders.map((order) => {
            if (order._id === order_id) {
              return { ...order, pickUpStatus: true };
            }
            return order;
          });
        });
        onClose();
        try {
          await postNotif(notification);
        } catch (err) {
          // Best-effort: the pickup is already recorded.
        }
      }
    } catch (err) {
      handleToast(
        'Error Updating Pickup Status',
        getApiErrorMessage(err),
        'error'
      );
    }
  };

  // Deleting an order is irreversible — the server hard-deletes it. A single
  // click on a small red icon should not be able to do that.
  const [orderToDelete, setOrderToDelete] = useState(null);
  const confirmDelete = useDisclosure();
  const cancelDeleteRef = useRef(null);

  const handleDeleteOrder = async (order_id) => {
    try {
      const response = await deleteOrder(order_id);
      if (response.status === 200) {
        handleToast('Order Deleted Successfully', '', 'success');
        setOrders((prevOrders) =>
          prevOrders.filter((order) => order._id !== order_id)
        );
      }
    } catch (err) {
      handleToast('Error Deleting Order', getApiErrorMessage(err), 'error');
    }
  };

  const handleCancelOrder = async (order_id) => {
    try {
      const response = await cancelOrder(order_id);
      if (response.status === 200) {
        handleToast('Order Cancelled', '', 'success');
        // Kept and marked, as on the server: the order stays in the history.
        setOrders((prevOrders) =>
          prevOrders.map((order) =>
            order._id === order_id ? { ...order, status: 'cancelled' } : order
          )
        );
        onClose();
      }
    } catch (err) {
      handleToast(
        'Could not cancel order',
        err.response?.data?.message || '',
        'error'
      );
    }
  };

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

  const paged = paginate(filteredOrders, page);

  if (loading) {
    return (
      <Center>
        <Loader />
      </Center>
    );
  }

  // A real auth failure is redirected by the 401 interceptor in utils/apis;
  // anything else (network, 5xx) is retryable, so do not bounce to login.
  if (error) {
    return (
      <VStack align="start" gap={8} w="100%" minW={0}>
        <PageTitle>Your orders</PageTitle>
        <EmptyState
          title="Could not load your orders"
          description={error}
          action="Retry"
          onAction={loadOrders}
        />
      </VStack>
    );
  }

  // The same controls serve the desktop table and the phone cards, so a new
  // action cannot appear in one layout and be missing from the other.
  const orderActions = (order) => (
    <>
      <Button
        colorScheme="gray"
        size="sm"
        color="#584BAC"
        onClick={() => handleCardClick(order)}
      >
        View Details
      </Button>
      <Button
        size="sm"
        variant="outline"
        color="#584BAC"
        borderColor="#584BAC"
        onClick={() => {
          setOrderForInvoice(order);
          invoice.onOpen();
        }}
      >
        Receipt
      </Button>
      <Button
        size="sm"
        color="#ffffff"
        bgColor="green.500"
        isDisabled={busy || payingOrderId !== null}
        // A paid order has nothing left to pay; a permanently greyed-out Pay
        // button next to every settled order just looks broken.
        display={
          order.paid ||
          isClosedOrder(order) ||
          !order.acceptedStatus ||
          !order.pickUpStatus
            ? 'none'
            : 'block'
        }
        _hover={{ bgColor: 'green.600' }}
        isLoading={isPending(`pay-${order._id}`) || payingOrderId === order._id}
        loadingText="Opening"
        onClick={() => run(`pay-${order._id}`, () => handlePayment(order))}
      >
        Pay
      </Button>
      <Button
        size="sm"
        color="#ffffff"
        bgColor="#584BAC"
        _hover={{ bgColor: '#A0A0AE' }}
        display={
          order.deliveredStatus &&
          !order.reviewed &&
          !reviewedIds.includes(order._id)
            ? 'block'
            : 'none'
        }
        onClick={() => {
          setOrderToRate(order);
          rate.onOpen();
        }}
      >
        Rate
      </Button>
      <Button
        size="sm"
        variant="outline"
        colorScheme="purple"
        display={
          !order.pickUpStatus && !isClosedOrder(order) ? 'block' : 'none'
        }
        onClick={() => {
          setOrderToReschedule(order);
          reschedule.onOpen();
        }}
      >
        Reschedule
      </Button>
      <Button
        size="sm"
        variant="outline"
        colorScheme="orange"
        display={
          order.acceptedStatus && !order.pickUpStatus && !isClosedOrder(order)
            ? 'block'
            : 'none'
        }
        isLoading={isPending(`cancel-${order._id}`)}
        isDisabled={busy}
        onClick={() =>
          run(`cancel-${order._id}`, () => handleCancelOrder(order._id))
        }
      >
        Cancel
      </Button>
      <IconButton
        size="sm"
        colorScheme="red"
        aria-label="Delete Order"
        icon={<MdDelete size={20} />}
        // Paid orders are financial records and are never deleted (the server
        // refuses too); an accepted order is in the launderer's hands.
        display={order.paid ? 'none' : 'inline-flex'}
        isDisabled={order.acceptedStatus && !isClosedOrder(order)}
        onClick={() => {
          setOrderToDelete(order);
          confirmDelete.onOpen();
        }}
      />
    </>
  );

  return (
    <VStack align="start" gap={{ base: 8, md: 14 }} w="100%" minW={0}>
      <PageTitle>Your orders</PageTitle>
      <CheckboxGroup>
        {/* Wraps rather than scrolling sideways: a filter that runs off the
            edge of a phone is a filter nobody knows exists. */}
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
      {/* A seven-column table cannot fit a phone. Below md the same orders
          render as cards, so Status, Payment and every action stay reachable —
          on the table they were simply off-screen. */}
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
                {/* No order reference column. It is the tail of a database
                    id — useful on a receipt or in a support conversation,
                    and noise in a list a student is scanning. It stays in
                    View Details, on the receipt, and on the delete
                    confirmation, where identifying the exact order is the
                    whole point. */}
                <Th>Pickup</Th>
                <Th isNumeric>Items</Th>
                <Th isNumeric>Total</Th>
                <Th>Status</Th>
                <Th>Payment</Th>
                <Th textAlign="right">Actions</Th>
              </Tr>
            </Thead>
            <Tbody>
              {paged.rows.map((order) => (
                <Tr key={order._id}>
                  <Td whiteSpace="nowrap">{formatDate(order.pickupDate)}</Td>
                  <Td isNumeric>{getTotalQuantity(order.items)}</Td>
                  <Td isNumeric whiteSpace="nowrap">
                    {formatCurrency(order.orderTotal)}
                  </Td>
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
                  <Td textAlign="right" whiteSpace="nowrap">
                    <Flex gap={2} justify="flex-end" align="center">
                      {orderActions(order)}
                    </Flex>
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
            <Flex justify="space-between" align="baseline" gap={2} mb="0.5rem">
              <Text fontWeight={600} color="gray.700">
                Pickup {formatDate(order.pickupDate)}
              </Text>
              <Text fontWeight={700} fontSize="1.05rem">
                {formatCurrency(order.orderTotal)}
              </Text>
            </Flex>
            <Wrap spacing={2} mb="0.6rem" shouldWrapChildren>
              <Tag size="sm" colorScheme={orderStatus(order).scheme}>
                {orderStatus(order).label}
              </Tag>
              <Tag size="sm" colorScheme={paidStatus(order).scheme}>
                {paidStatus(order).label}
              </Tag>
            </Wrap>
            <Text fontSize="sm" color="gray.500" mb="0.75rem">
              {getTotalQuantity(order.items)} item
              {getTotalQuantity(order.items) === 1 ? '' : 's'}
            </Text>
            {/* A plain wrapping flex, not Wrap+shouldWrapChildren: the
                actions come back as a fragment, which Wrap would treat as a
                single item and leave on one unwrappable row. */}
            <Flex gap={2} wrap="wrap">
              {orderActions(order)}
            </Flex>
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
              description="When you place an order it will appear here, with its status and receipt."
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

      {selectedOrder && (
        <OrderDetailModal
          isOpen={isOpen}
          onClose={onClose}
          order={selectedOrder}
          partyTitle="Launderer"
          party={{
            name: selectedOrder.launderer?.username,
            phone: selectedOrder.launderer?.phone_number,
          }}
          trackerHint="Where each garment is right now."
          actions={
            selectedOrder.acceptedStatus &&
            !selectedOrder.pickUpStatus &&
            !isClosedOrder(selectedOrder) ? (
              <Button
                size="sm"
                colorScheme="purple"
                isLoading={isPending('pickup')}
                onClick={() =>
                  run('pickup', () =>
                    handleUpdatePickupStatus(selectedOrder._id)
                  )
                }
              >
                Confirm pickup
              </Button>
            ) : null
          }
        />
      )}

      <RateOrderModal
        isOpen={rate.isOpen}
        onClose={rate.onClose}
        order={orderToRate}
        onRated={(id) => setReviewedIds((prev) => [...prev, id])}
      />

      <RescheduleModal
        isOpen={reschedule.isOpen}
        onClose={reschedule.onClose}
        order={orderToReschedule}
        onRescheduled={(updated) =>
          setOrders((prev) =>
            prev.map((o) => (o._id === updated._id ? updated : o))
          )
        }
      />

      <InvoiceModal
        isOpen={invoice.isOpen}
        onClose={invoice.onClose}
        order={orderForInvoice}
      />

      <AlertDialog
        isOpen={confirmDelete.isOpen}
        leastDestructiveRef={cancelDeleteRef}
        onClose={confirmDelete.onClose}
        isCentered
      >
        <AlertDialogOverlay>
          <AlertDialogContent>
            <AlertDialogHeader fontSize="lg" fontWeight="bold">
              Delete order {shortOrderRef(orderToDelete?._id)}?
            </AlertDialogHeader>
            <AlertDialogBody>
              This permanently removes the order and its receipt. It cannot be
              undone.
            </AlertDialogBody>
            <AlertDialogFooter gap={3}>
              <Button ref={cancelDeleteRef} onClick={confirmDelete.onClose}>
                Keep order
              </Button>
              <Button
                colorScheme="red"
                isLoading={isPending('delete-order')}
                loadingText="Deleting"
                onClick={() => {
                  const id = orderToDelete?._id;
                  confirmDelete.onClose();
                  setOrderToDelete(null);
                  if (id) run('delete-order', () => handleDeleteOrder(id));
                }}
              >
                Delete order
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </VStack>
  );
}

export default OrderDetail;
