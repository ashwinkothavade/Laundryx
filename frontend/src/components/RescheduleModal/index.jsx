import {
  Button,
  FormControl,
  FormLabel,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Stack,
  Text,
  useToast,
} from '@chakra-ui/react';
import moment from 'moment';
import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import {
  getLaundererCatalog,
  getSettings,
  rescheduleOrder,
} from '../../utils/apis';
import { getApiErrorMessage } from '../../utils/errors';
import { formatDate } from '../../utils/format';
import Dropdown from '../Dropdown';

function RescheduleModal({ isOpen, onClose, order, onRescheduled }) {
  const [timeSlots, setTimeSlots] = useState([]);
  const [pickupDate, setPickupDate] = useState('');
  const [pickupTime, setPickupTime] = useState('');
  const [deliveryTime, setDeliveryTime] = useState('');
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (!isOpen) return undefined;
    // The server only accepts times the launderer offers, so show those; the
    // platform list is the fallback when they have not set any.
    let live = true;
    const username = order?.launderer?.username;
    Promise.allSettled([
      getSettings(),
      username ? getLaundererCatalog(username) : Promise.reject(),
    ]).then(([settings, catalog]) => {
      if (!live) return;
      const own =
        catalog.status === 'fulfilled'
          ? catalog.value.data.availableTimeSlots
          : null;
      if (own?.length) {
        setTimeSlots(own);
      } else {
        setTimeSlots(
          settings.status === 'fulfilled'
            ? settings.value.data.settings?.timeSlots || []
            : []
        );
      }
    });
    if (order) {
      setPickupDate(order.pickupDate || '');
      setPickupTime(order.pickupTime || '');
      setDeliveryTime(order.deliveryTime || '');
    }
    return () => {
      live = false;
    };
  }, [isOpen, order]);

  // The order's current date is always offered. If it is a day that has
  // already started to slip out of the next-three-days window, the select had
  // no matching option and showed up blank — as if no date were chosen.
  const dateOptions = [
    ...new Set([
      ...(order?.pickupDate ? [order.pickupDate] : []),
      ...[0, 1, 2].map((d) =>
        moment().add(d, 'days').format('ddd, D MMM YYYY')
      ),
    ]),
  ];

  const unchanged =
    !!order &&
    pickupDate === (order.pickupDate || '') &&
    pickupTime === (order.pickupTime || '') &&
    deliveryTime === (order.deliveryTime || '');
  const incomplete = !pickupDate || !pickupTime || !deliveryTime;

  const submit = async () => {
    setSaving(true);
    try {
      const body = { pickupDate, pickupTime, deliveryTime };
      // Delivery is two days after pickup (the rule used when the order was
      // placed); leaving the old date would deliver before the new pickup.
      if (pickupDate !== order.pickupDate) {
        const pickup = moment(pickupDate, 'ddd, D MMM YYYY');
        if (pickup.isValid()) {
          body.deliveryDate = pickup.add(2, 'days').format('ddd, D MMM YYYY');
        }
      }
      const res = await rescheduleOrder(order._id, body);
      toast({
        position: 'top',
        title: 'Order rescheduled',
        status: 'success',
        duration: 2000,
      });
      if (onRescheduled) onRescheduled(res.data.updatedOrder);
      onClose();
    } catch (err) {
      toast({
        position: 'top',
        title: 'Could not reschedule',
        description: getApiErrorMessage(err),
        status: 'error',
        duration: 2500,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} isCentered size="md">
      <ModalOverlay />
      <ModalContent mx={{ base: 3, md: 0 }}>
        <ModalHeader>
          Reschedule order
          {order && (
            <Text fontSize="sm" fontWeight={400} color="gray.500">
              Currently {formatDate(order.pickupDate)}, {order.pickupTime}{' '}
              pickup, {order.deliveryTime} delivery
            </Text>
          )}
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          <Stack gap={4}>
            <FormControl>
              <FormLabel>Pickup date</FormLabel>
              <Dropdown
                value={pickupDate}
                onChange={setPickupDate}
                options={dateOptions.map((d) => ({ value: d, label: d }))}
              />
            </FormControl>
            <FormControl>
              <FormLabel>Pickup time</FormLabel>
              <Dropdown
                placeholder="Select time"
                value={pickupTime}
                onChange={setPickupTime}
                options={timeSlots.map((t) => ({ value: t, label: t }))}
              />
            </FormControl>
            <FormControl>
              <FormLabel>Delivery time</FormLabel>
              <Dropdown
                placeholder="Select time"
                value={deliveryTime}
                onChange={setDeliveryTime}
                options={timeSlots.map((t) => ({ value: t, label: t }))}
              />
            </FormControl>
          </Stack>
        </ModalBody>
        <ModalFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            bg="#584BAC"
            color="white"
            _hover={{ bg: '#473A93' }}
            isLoading={saving}
            isDisabled={unchanged || incomplete}
            onClick={submit}
          >
            Save changes
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

RescheduleModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  order: PropTypes.shape({
    _id: PropTypes.string,
    launderer: PropTypes.shape({ username: PropTypes.string }),
    pickupDate: PropTypes.string,
    pickupTime: PropTypes.string,
    deliveryTime: PropTypes.string,
  }),
  onRescheduled: PropTypes.func,
};

RescheduleModal.defaultProps = {
  order: null,
  onRescheduled: null,
};

export default RescheduleModal;
