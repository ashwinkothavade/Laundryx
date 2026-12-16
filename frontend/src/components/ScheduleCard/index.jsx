import {
  Box,
  Button,
  Divider,
  Flex,
  HStack,
  Input,
  Stack,
  Switch,
  Text,
  useToast,
} from '@chakra-ui/react';
import moment from 'moment';
import React, { useEffect, useState } from 'react';
import { FaTruckPickup, FaUser } from 'react-icons/fa';
import { FaLocationCrosshairs, FaLocationDot } from 'react-icons/fa6';
import { TbTruckDelivery } from 'react-icons/tb';
import { useNavigate } from 'react-router-dom';
import useAuthStore from '../Store/AuthStore';
import useOrderStore from '../Store/OrderStore';
import { getApiErrorMessage } from '../../utils/errors';
import {
  createOrder,
  getLaundererCatalog,
  getSettings,
  postNotif,
  previewCoupon,
} from '../../utils/apis';
import { useAsyncAction } from '../../hooks/useAsyncAction';
import Dropdown from '../Dropdown';

function ScheduleCard() {
  const {
    clearSchedule,
    order,
    setPickupDate,
    setPickupTime,
    setDeliveryTime,
    setPickupAddress,
    setDeliveryAddress,
    setFulfilmentMode,
    setExpress,
    setCouponCode,
    clearItems,
  } = useOrderStore((state) => ({
    clearSchedule: state.clearSchedule,
    order: state.order,
    setPickupDate: state.setPickupDate,
    setPickupTime: state.setPickupTime,
    setDeliveryTime: state.setDeliveryTime,
    setPickupAddress: state.setPickupAddress,
    setDeliveryAddress: state.setDeliveryAddress,
    setFulfilmentMode: state.setFulfilmentMode,
    setExpress: state.setExpress,
    setCouponCode: state.setCouponCode,
    clearItems: state.clearItems,
  }));
  const isHomePickup = order.fulfilmentMode !== 'self_dropoff';
  const [expressSurcharge, setExpressSurcharge] = useState(0);
  const [couponStatus, setCouponStatus] = useState(null);
  const { userName, userHostel, userRollNumber } = useAuthStore((state) => ({
    userName: state.userName,
    userHostel: state.userHostel,
    userRollNumber: state.userRollNumber,
  }));

  // Locations and time slots come from the admin-managed dynamic settings
  // (nothing hardcoded).
  const [locations, setLocations] = useState([]);
  const [timeSlots, setTimeSlots] = useState([]);

  const toast = useToast();

  const { run, isPending, busy } = useAsyncAction();
  const navigate = useNavigate();

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const res = await getSettings();
        setLocations(res.data.settings?.locations || []);
        let slots = res.data.settings?.timeSlots || [];
        // Prefer the chosen launderer's own available slots if they set any.
        if (order.launderer) {
          try {
            const cat = await getLaundererCatalog(order.launderer);
            if (cat.data.availableTimeSlots?.length) {
              slots = cat.data.availableTimeSlots;
            }
            setExpressSurcharge(cat.data.expressSurcharge || 0);
          } catch (e) {
            // ignore — fall back to global slots
          }
        }
        setTimeSlots(slots);
      } catch (err) {
        // Non-fatal — the selects will just be empty until settings load.
      }
    };
    loadSettings();
  }, [order.launderer]);

  const handleToast = (title, description, status) => {
    toast({
      position: 'top',
      title,
      description,
      status,
      duration: 2000,
      isClosable: true,
    });
  };

  const applyCoupon = async () => {
    if (!order.couponCode) {
      setCouponStatus(null);
      return;
    }
    try {
      const res = await previewCoupon(order.couponCode, order.orderTotal);
      setCouponStatus(res.data);
    } catch (e) {
      setCouponStatus({ valid: false, discount: 0, message: 'Invalid coupon' });
    }
  };

  const discount = couponStatus?.valid ? couponStatus.discount : 0;
  const expressCharge = order.express ? expressSurcharge : 0;
  const estimatedTotal = Math.max(
    0,
    order.orderTotal + expressCharge - discount
  );

  const handleConfirmSchedule = () => {
    // Values are written to the (persisted) store live via each Select's
    // onChange, so here we only validate that everything is filled.
    const addressesOk =
      !isHomePickup || (order.pickupAddress && order.deliveryAddress);
    if (
      !order.pickupDate ||
      !order.pickupTime ||
      !order.deliveryTime ||
      !addressesOk ||
      !order.launderer
    ) {
      handleToast('Please confirm all the details.', '', 'error');
      return;
    }
    handleToast(
      'All schedule details are added.',
      'Order can now be confirmed and placed.',
      'success'
    );
  };

  const handleConfirmOrder = async (e) => {
    e.preventDefault();
    if (userHostel === '' || userRollNumber === '') {
      handleToast(
        'Incomplete Details',
        'Please complete your profile to place an order.',
        'error'
      );
      return;
    }
    const addressesOk =
      !isHomePickup || (order.pickupAddress && order.deliveryAddress);
    if (
      !order.pickupDate ||
      !order.pickupTime ||
      !order.deliveryTime ||
      !addressesOk ||
      !order.launderer
    ) {
      handleToast('Please confirm all schedule details.', '', 'error');
      return;
    }
    const notification = {
      student: userName,
      launderer: order.launderer,
      message: `New order placed by ${userName} of ${userHostel}, roll: ${userRollNumber}`,
      orderId: '',
    };
    try {
      // eslint-disable-next-line no-unused-vars
      const response = await createOrder(order);
      handleToast(
        'Order placed successfully',
        'Wait for launderer to accept your order',
        'success'
      );

      const notifResponse = await postNotif(notification);
      if (notifResponse.status !== 500) {
        console.log(notifResponse);
      }
      clearSchedule();
      clearItems();
      // Land on the order that was just placed, not back on an empty basket.
      navigate('/dashboard/orders');
    } catch (err) {
      handleToast('Error', getApiErrorMessage(err), 'error');
    }
  };

  return (
    <Stack align="center" gap={6}>
      <Stack
        border="2px solid gray"
        boxShadow="0px 0px 20px 0px rgba(0, 0, 0, 0.20)"
        borderRadius="1rem"
        w={{ base: '20rem', md: '32rem' }}
        py="1.5rem"
        px={{ base: '1.5rem', md: '2.5rem' }}
        gap={3}
      >
        <Text color="#0B5D57" fontWeight={600}>
          How would you like to hand over your laundry?
        </Text>
        <Flex gap={3} direction={{ base: 'column', sm: 'row' }}>
          <Button
            flex="1"
            variant={isHomePickup ? 'solid' : 'outline'}
            bg={isHomePickup ? '#0B5D57' : 'transparent'}
            color={isHomePickup ? 'white' : '#0B5D57'}
            borderColor="#0B5D57"
            _hover={{ bg: isHomePickup ? '#084A45' : '#E6F0EE' }}
            onClick={() => setFulfilmentMode('home_pickup')}
          >
            Home pickup
          </Button>
          <Button
            flex="1"
            variant={!isHomePickup ? 'solid' : 'outline'}
            bg={!isHomePickup ? '#0B5D57' : 'transparent'}
            color={!isHomePickup ? 'white' : '#0B5D57'}
            borderColor="#0B5D57"
            _hover={{ bg: !isHomePickup ? '#084A45' : '#E6F0EE' }}
            onClick={() => setFulfilmentMode('self_dropoff')}
          >
            Drop off at launderer
          </Button>
        </Flex>
        <Text fontSize="sm" color="gray.500">
          {isHomePickup
            ? 'The launderer will collect from and deliver to your address.'
            : 'You will drop your laundry at the launderer and collect it there. No address needed.'}
        </Text>
      </Stack>
      <Flex
        direction={{ base: 'column', md: 'row' }}
        border="2px solid gray"
        boxShadow="0px 0px 20px 0px rgba(0, 0, 0, 0.20)"
        borderRadius="1rem"
        justify="center"
        w={{ base: '20rem', md: '32rem' }}
        py="2rem"
        px={{ base: '2rem', md: '2.5rem' }}
        gap={{ base: 6, md: 8 }}
      >
        <Flex
          direction="column"
          justify="space-between"
          align="start"
          gap={{ base: 4, md: '' }}
        >
          <Flex align="center" gap={2}>
            <FaTruckPickup color="#0B5D57" size="25" />
            <Text color="#0B5D57" fontWeight={600}>
              Pickup Schedule
            </Text>
          </Flex>
          <Dropdown
            placeholder="Select date"
            w="11rem"
            value={order.pickupDate}
            onChange={setPickupDate}
            options={[0, 1, 2].map((n) => {
              const d = moment().add(n, 'days').format('ddd, D MMM YYYY');
              return { value: d, label: d };
            })}
          />
          <Dropdown
            placeholder="Select time"
            w="11rem"
            value={order.pickupTime}
            onChange={setPickupTime}
            options={timeSlots.map((t) => ({ value: t, label: t }))}
          />
        </Flex>
        <Divider
          orientation={{ base: 'horizontal', md: 'vertical' }}
          border="1px solid gray"
          height={{ base: '', md: '9rem' }}
        />
        <Flex
          direction="column"
          justify="space-between"
          align="start"
          gap={{ base: 4, md: '' }}
        >
          <Flex align="center" gap={2}>
            <TbTruckDelivery color="#0B5D57" size="25" />
            <Text color="#0B5D57" fontWeight={600}>
              Delivery Schedule
            </Text>
          </Flex>
          <Text>{order.deliveryDate}</Text>
          <Dropdown
            placeholder="Select time"
            w="11rem"
            value={order.deliveryTime}
            onChange={setDeliveryTime}
            options={timeSlots.map((t) => ({ value: t, label: t }))}
          />
        </Flex>
      </Flex>
      <Stack
        border="2px solid gray"
        boxShadow="0px 0px 20px 0px rgba(0, 0, 0, 0.20)"
        borderRadius="1rem"
        w={{ base: '20rem', md: '32rem' }}
        py="2rem"
        px={{ base: '1.5rem', md: '2.5rem' }}
        gap={4}
      >
        {isHomePickup && (
          <>
            <Flex align="center" justify="space-between">
              <HStack gap={2}>
                <Box display={{ base: 'none', md: 'block' }}>
                  <FaLocationDot color="#0B5D57" size="20" />
                </Box>
                <Text color="#0B5D57" fontWeight={600}>
                  Pickup Address
                </Text>
              </HStack>
              <Dropdown
                placeholder="Select location"
                w={{ base: '9rem', md: '12rem' }}
                value={order.pickupAddress}
                onChange={setPickupAddress}
                options={locations.map((loc) => ({ value: loc, label: loc }))}
              />
            </Flex>
            <Flex align="center" justify="space-between">
              <HStack gap={2}>
                <Box display={{ base: 'none', md: 'block' }}>
                  <FaLocationCrosshairs color="#0B5D57" size="20" />
                </Box>
                <Text color="#0B5D57" fontWeight={600}>
                  Delivery Address
                </Text>
              </HStack>
              <Dropdown
                placeholder="Select location"
                w={{ base: '9rem', md: '12rem' }}
                value={order.deliveryAddress}
                onChange={setDeliveryAddress}
                options={locations.map((loc) => ({ value: loc, label: loc }))}
              />
            </Flex>
          </>
        )}
        <Flex align="center" justify="space-between">
          <HStack gap={2}>
            <Box display={{ base: 'none', md: 'block' }}>
              <FaUser color="#0B5D57" size="20" />
            </Box>
            <Text color="#0B5D57" fontWeight={600}>
              Launderer
            </Text>
          </HStack>
          <Text fontWeight={600} color="#0B5D57">
            {order.launderer || 'Not selected'}
          </Text>
        </Flex>
      </Stack>
      <Stack
        border="2px solid gray"
        boxShadow="0px 0px 20px 0px rgba(0, 0, 0, 0.20)"
        borderRadius="1rem"
        w={{ base: '20rem', md: '32rem' }}
        py="1.5rem"
        px={{ base: '1.5rem', md: '2.5rem' }}
        gap={3}
      >
        <Text color="#0B5D57" fontWeight={600}>
          Extras
        </Text>
        {expressSurcharge > 0 && (
          <Flex justify="space-between" align="center">
            <Text>Express service (+₹{expressSurcharge})</Text>
            <Switch
              colorScheme="purple"
              isChecked={order.express}
              onChange={(e) => setExpress(e.target.checked)}
            />
          </Flex>
        )}
        <Flex gap={2}>
          <Input
            placeholder="Coupon code"
            focusBorderColor="#0B5D57"
            value={order.couponCode}
            onChange={(e) => {
              setCouponCode(e.target.value);
              setCouponStatus(null);
            }}
          />
          <Button
            variant="outline"
            colorScheme="purple"
            isLoading={isPending('coupon')}
            isDisabled={busy}
            onClick={() => run('coupon', applyCoupon)}
          >
            Apply
          </Button>
        </Flex>
        {couponStatus && (
          <Text
            fontSize="sm"
            color={couponStatus.valid ? 'green.600' : 'red.500'}
          >
            {couponStatus.valid
              ? `Coupon applied: -₹${couponStatus.discount}`
              : couponStatus.message}
          </Text>
        )}
        <Divider />
        <Flex justify="space-between">
          <Text>Subtotal</Text>
          <Text>₹{order.orderTotal}</Text>
        </Flex>
        {expressCharge > 0 && (
          <Flex justify="space-between">
            <Text>Express</Text>
            <Text>+₹{expressCharge}</Text>
          </Flex>
        )}
        {discount > 0 && (
          <Flex justify="space-between" color="green.600">
            <Text>Discount</Text>
            <Text>-₹{discount}</Text>
          </Flex>
        )}
        <Flex justify="space-between" fontWeight={700} fontSize="1.1rem">
          <Text>Total</Text>
          <Text>₹{estimatedTotal}</Text>
        </Flex>
      </Stack>
      <HStack gap={{ base: 4, sm: 6, md: 8 }}>
        <Button
          bg="#0B5D57"
          color="#FFFFFF"
          _hover={{ bg: '#084A45' }}
          onClick={handleConfirmSchedule}
        >
          Confirm Schedule
        </Button>
        <Button
          bg="#0B5D57"
          color="#FFFFFF"
          _hover={{ bg: '#084A45' }}
          isLoading={isPending('place-order')}
          loadingText="Placing order"
          isDisabled={busy}
          onClick={(e) => run('place-order', () => handleConfirmOrder(e))}
        >
          Confirm Order
        </Button>
      </HStack>
    </Stack>
  );
}

export default ScheduleCard;
