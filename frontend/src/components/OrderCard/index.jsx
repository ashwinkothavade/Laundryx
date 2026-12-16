import {
  Box,
  Button,
  Center,
  Flex,
  Grid,
  GridItem,
  HStack,
  IconButton,
  Text,
  useToast,
} from '@chakra-ui/react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { HiArrowLongRight } from 'react-icons/hi2';
import { MdAdd, MdRemove } from 'react-icons/md';
import { useNavigate } from 'react-router-dom';
import ClothingIcon from '../ClothingIcon';
import Loader from '../Loader';
import LaundererPicker from '../LaundererPicker';
import LaundererProfile, { Monogram, Stars } from '../LaundererProfile';
import useOrderStore from '../Store/OrderStore';
import { fetchLaundererDirectory, getLaundererCatalog } from '../../utils/apis';

function SectionHead({ n, title, note, action }) {
  return (
    <Flex
      align="baseline"
      justify="space-between"
      gap={3}
      pb="0.6rem"
      mb="1.25rem"
      borderBottom="1px solid"
      borderColor="lx.line"
    >
      <HStack spacing={3} align="baseline">
        <Text fontSize="1rem" color="lx.muted" fontWeight={500}>
          {n}
        </Text>
        <Text fontWeight={500} fontSize="1.5rem" lineHeight={1.1}>
          {title}
        </Text>
        {note && (
          <Text
            fontSize="sm"
            color="lx.muted"
            display={{ base: 'none', sm: 'block' }}
          >
            {note}
          </Text>
        )}
      </HStack>
      {action}
    </Flex>
  );
}

SectionHead.propTypes = {
  n: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  note: PropTypes.string,
  action: PropTypes.node,
};
SectionHead.defaultProps = { note: '', action: null };

function QtyStepper({ value, onChange, label }) {
  return (
    <HStack
      spacing={0}
      border="1px solid"
      borderColor={value ? 'lx.ink' : 'lx.line'}
      borderRadius="0.6rem"
      bg="white"
    >
      <IconButton
        aria-label={`Decrease ${label}`}
        icon={<MdRemove />}
        size="sm"
        variant="ghost"
        isDisabled={value === 0}
        onClick={() => onChange(Math.max(0, value - 1))}
      />
      <Text
        w="2rem"
        textAlign="center"
        fontWeight={600}
        sx={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {value}
      </Text>
      <IconButton
        aria-label={`Increase ${label}`}
        icon={<MdAdd />}
        size="sm"
        variant="ghost"
        onClick={() => onChange(value + 1)}
      />
    </HStack>
  );
}

QtyStepper.propTypes = {
  value: PropTypes.number.isRequired,
  onChange: PropTypes.func.isRequired,
  label: PropTypes.string.isRequired,
};

function OrderCard() {
  const { order, updateItems, clearItems, setLaunderer } = useOrderStore(
    (state) => ({
      order: state.order,
      updateItems: state.updateItems,
      clearItems: state.clearItems,
      setLaunderer: state.setLaunderer,
    })
  );

  const [directory, setDirectory] = useState([]);
  const [loadingDirectory, setLoadingDirectory] = useState(true);
  const [catalog, setCatalog] = useState([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [quantities, setQuantities] = useState({});
  const [changing, setChanging] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();

  const handleToast = (title, description, status) =>
    toast({
      position: 'top',
      title,
      description,
      status,
      isClosable: true,
      duration: 2000,
    });

  useEffect(() => {
    fetchLaundererDirectory()
      .then((res) => setDirectory(res.data.launderers || []))
      .catch(() => setDirectory([]))
      .finally(() => setLoadingDirectory(false));
  }, []);

  // Only the latest request may write the catalog: switching launderer
  // quickly must not leave the earlier launderer's (slower) items on screen,
  // which would be priced and ordered against the wrong launderer.
  const catalogRequest = useRef(0);

  // Load the chosen launderer's catalog whenever the selection changes.
  const loadCatalog = async (username) => {
    catalogRequest.current += 1;
    const id = catalogRequest.current;
    if (!username) {
      setCatalog([]);
      setLoadingCatalog(false);
      return;
    }
    setLoadingCatalog(true);
    try {
      const res = await getLaundererCatalog(username);
      if (id !== catalogRequest.current) return;
      setCatalog(res.data.items || []);
    } catch (err) {
      if (id !== catalogRequest.current) return;
      setCatalog([]);
      handleToast('Could not load this launderer’s catalog', '', 'error');
    } finally {
      if (id === catalogRequest.current) setLoadingCatalog(false);
    }
  };

  useEffect(() => {
    if (order.launderer) loadCatalog(order.launderer);
  }, []);

  const handleLaundererChange = (username) => {
    setLaunderer(username);
    // Switching launderer invalidates the current items (prices differ).
    clearItems();
    setQuantities({});
    setChanging(false);
    loadCatalog(username);
  };

  const setQty = (id, value) =>
    setQuantities((prev) => ({ ...prev, [id]: value }));

  // Live preview of what the "Add" button will add.
  const pending = useMemo(() => {
    let count = 0;
    let total = 0;
    catalog.forEach((item) => {
      const qty = quantities[item._id] || 0;
      count += qty;
      total += qty * item.price;
    });
    return { count, total };
  }, [quantities, catalog]);

  const grouped = useMemo(() => {
    const map = new Map();
    catalog.forEach((c) => {
      if (!map.has(c.clothingType)) map.set(c.clothingType, []);
      map.get(c.clothingType).push(c);
    });
    return [...map.entries()];
  }, [catalog]);

  const chosen = directory.find((l) => l.username === order.launderer);

  const handleAddItems = () => {
    const newItems = catalog
      .filter((item) => (quantities[item._id] || 0) > 0)
      .map((item) => ({
        name: item.clothingType,
        washType: item.washType,
        quantity: quantities[item._id],
        pricePerItem: item.price,
      }));
    if (newItems.length === 0) {
      handleToast('Set a quantity on at least one item first.', '', 'error');
      return;
    }
    updateItems(newItems);
    handleToast('Items added to the order.', '', 'success');
    setQuantities({});
  };

  const handleCheckout = () => {
    if (order.items.length === 0) {
      handleToast(
        'Please add items before proceeding to checkout',
        '',
        'error'
      );
      return;
    }
    navigate('/CheckoutPage');
  };

  const showPicker = !order.launderer || changing;

  return (
    <Box
      maxW="78rem"
      mx="auto"
      px={{ base: '1rem', md: '2rem' }}
      pt={{ base: '1rem', md: '0.5rem' }}
      pb="4rem"
    >
      <Box mb="2.5rem">
        <Text
          as="h1"
          fontWeight={700}
          fontSize={{ base: '2rem', md: '2.75rem' }}
          lineHeight={1.05}
        >
          Pick who washes, then
          <br />
          tell them what.
        </Text>
      </Box>

      <Grid
        templateColumns={{ base: '1fr', lg: '1fr 21rem' }}
        gap={{ base: '2.5rem', lg: '3rem' }}
        alignItems="start"
      >
        <GridItem minW={0}>
          <SectionHead
            n="01"
            title="Launderer"
            note={showPicker ? 'Open one to see ratings and prices' : ''}
          />

          {showPicker ? (
            <Box mb="3rem">
              <LaundererPicker
                directory={directory}
                loading={loadingDirectory}
                selected={order.launderer}
                onSelect={handleLaundererChange}
              />
              {changing && (
                <Button
                  mt="1rem"
                  size="sm"
                  variant="ghost"
                  onClick={() => setChanging(false)}
                >
                  Keep {order.launderer}
                </Button>
              )}
            </Box>
          ) : (
            <Flex
              mb="3rem"
              align="center"
              justify="space-between"
              gap={4}
              flexWrap="wrap"
              bg="white"
              border="1px solid"
              borderColor="lx.line"
              borderRadius="0.6rem"
              p="1rem 1.25rem"
            >
              <HStack spacing={4}>
                <Monogram name={order.launderer} size="3rem" />
                <Box>
                  <Text fontWeight={500} fontSize="1.4rem" lineHeight={1.15}>
                    {order.launderer}
                  </Text>
                  <HStack spacing={2} fontSize="sm" color="lx.muted">
                    <Stars value={chosen?.avgRating || 0} size={14} />
                    <Text>
                      {chosen?.avgRating
                        ? `${chosen.avgRating.toFixed(1)} (${chosen.reviewCount})`
                        : 'No reviews yet'}
                    </Text>
                    <Text>{catalog.length} items</Text>
                  </HStack>
                </Box>
              </HStack>
              <HStack spacing={2}>
                {chosen && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setProfileOpen(true)}
                  >
                    View profile
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setChanging(true)}
                >
                  Change
                </Button>
              </HStack>
            </Flex>
          )}

          <SectionHead
            n="02"
            title="Items"
            note={order.launderer ? 'Set quantities, then add' : ''}
          />

          {!order.launderer ? (
            <Text color="lx.muted" maxW="30rem">
              Choose a launderer first. Their clothing types, wash types and
              prices appear here.
            </Text>
          ) : loadingCatalog ? (
            <Center py="3rem">
              <Loader size="7rem" />
            </Center>
          ) : catalog.length === 0 ? (
            <Text color="lx.muted">
              This launderer hasn&apos;t added any items to their catalog yet.
            </Text>
          ) : (
            <>
              <Grid
                templateColumns={{ base: '1fr', xl: '1fr 1fr' }}
                columnGap="3rem"
                rowGap="1.75rem"
              >
                {grouped.map(([type, rows]) => (
                  <Box key={type}>
                    <Flex align="center" gap={3} mb="0.25rem">
                      <ClothingIcon name={type} size="2.25rem" />
                      <Text fontWeight={500} fontSize="1.2rem">
                        {type}
                      </Text>
                    </Flex>
                    {rows.map((item) => {
                      const qty = quantities[item._id] || 0;
                      return (
                        <Flex
                          key={item._id}
                          align="center"
                          justify="space-between"
                          gap={3}
                          py="0.6rem"
                          borderTop="1px solid"
                          borderColor="lx.line"
                        >
                          <Box minW={0}>
                            <Text noOfLines={1}>{item.washType}</Text>
                            <Text fontSize="sm" color="lx.muted">
                              ₹{item.price} each
                            </Text>
                          </Box>
                          <HStack spacing={4}>
                            {qty > 0 && (
                              <Text
                                fontWeight={600}
                                sx={{ fontVariantNumeric: 'tabular-nums' }}
                              >
                                ₹{qty * item.price}
                              </Text>
                            )}
                            <QtyStepper
                              value={qty}
                              onChange={(v) => setQty(item._id, v)}
                              label={`${type} ${item.washType}`}
                            />
                          </HStack>
                        </Flex>
                      );
                    })}
                  </Box>
                ))}
              </Grid>

              <Button
                mt="2rem"
                w={{ base: '100%', sm: 'auto' }}
                size="lg"
                isDisabled={pending.count === 0}
                onClick={handleAddItems}
              >
                {pending.count === 0
                  ? 'Add items'
                  : `Add ${pending.count} item${pending.count === 1 ? '' : 's'}, ₹${pending.total}`}
              </Button>
            </>
          )}
        </GridItem>

        <GridItem position={{ lg: 'sticky' }} top={{ lg: '6.5rem' }} w="100%">
          <OrderSummary
            order={order}
            onClear={() => {
              clearItems();
              handleToast('Items removed from the order.', '', 'info');
            }}
            onCheckout={handleCheckout}
          />
        </GridItem>
      </Grid>

      <LaundererProfile
        launderer={chosen || null}
        isOpen={profileOpen}
        isSelected
        onClose={() => setProfileOpen(false)}
        onChoose={() => setProfileOpen(false)}
      />
    </Box>
  );
}

function OrderSummary({ order, onClear, onCheckout }) {
  const hasItems = order.items.length > 0;
  const count = order.items.reduce((n, i) => n + i.quantity, 0);
  return (
    <Box
      bg="white"
      border="1px solid"
      borderColor="lx.line"
      borderRadius="0.6rem"
      p="1.25rem"
    >
      <Flex justify="space-between" align="baseline" mb="0.25rem">
        <Text fontWeight={500} fontSize="1.4rem">
          Your order
        </Text>
        <Text fontSize="sm" color="lx.muted">
          {count} item{count === 1 ? '' : 's'}
        </Text>
      </Flex>
      {order.launderer && (
        <Text fontSize="sm" color="lx.muted" mb="1rem">
          with {order.launderer}
        </Text>
      )}

      {!hasItems ? (
        <Text color="lx.muted" fontSize="sm" py="1.5rem">
          Nothing here yet. Set quantities on the left and add them.
        </Text>
      ) : (
        <Box mb="1rem" maxH="18rem" overflowY="auto">
          {order.items.map((item, i) => (
            <Flex
              key={i}
              justify="space-between"
              align="baseline"
              gap={3}
              py="0.5rem"
              borderTop="1px dotted"
              borderColor="lx.line"
            >
              <Box>
                <Text fontSize="sm" fontWeight={600}>
                  {item.quantity} × {item.name}
                </Text>
                <Text fontSize="xs" color="lx.muted">
                  {item.washType}
                </Text>
              </Box>
              <Text
                fontSize="sm"
                fontWeight={600}
                sx={{ fontVariantNumeric: 'tabular-nums' }}
              >
                ₹{item.quantity * item.pricePerItem}
              </Text>
            </Flex>
          ))}
        </Box>
      )}

      <Flex
        justify="space-between"
        align="baseline"
        borderTop="1px solid"
        borderColor="lx.line"
        pt="0.75rem"
        mb="1rem"
      >
        <Text fontWeight={600}>Subtotal</Text>
        <Text
          fontWeight={500}
          fontSize="1.6rem"
          sx={{ fontVariantNumeric: 'tabular-nums' }}
        >
          ₹{order.orderTotal}
        </Text>
      </Flex>

      <Button
        w="100%"
        rightIcon={<HiArrowLongRight size={22} />}
        isDisabled={!hasItems}
        onClick={onCheckout}
        mb="0.5rem"
      >
        Proceed to checkout
      </Button>
      <Button
        w="100%"
        variant="ghost"
        size="sm"
        isDisabled={!hasItems}
        onClick={onClear}
      >
        Clear items
      </Button>
    </Box>
  );
}

OrderSummary.propTypes = {
  order: PropTypes.shape({
    launderer: PropTypes.string,
    items: PropTypes.arrayOf(
      PropTypes.shape({
        name: PropTypes.string,
        washType: PropTypes.string,
        quantity: PropTypes.number,
        pricePerItem: PropTypes.number,
      })
    ).isRequired,
    orderTotal: PropTypes.number,
  }).isRequired,
  onClear: PropTypes.func.isRequired,
  onCheckout: PropTypes.func.isRequired,
};

export default OrderCard;
