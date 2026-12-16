import {
  Box,
  Button,
  Center,
  Flex,
  HStack,
  Input,
  InputGroup,
  InputLeftElement,
  Spinner,
  Text,
} from '@chakra-ui/react';
import React, { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { MdChevronRight, MdSearch } from 'react-icons/md';
import ClientPager, { paginate } from '../ClientPager';
import Dropdown from '../Dropdown';
import LaundererProfile, { Monogram, Stars } from '../LaundererProfile';

const SORTS = [
  { value: 'rating', label: 'Top rated' },
  { value: 'priceLow', label: 'Lowest price' },
  { value: 'name', label: 'Name (A to Z)' },
];

function FilterToggle({ active, onClick, children }) {
  return (
    <Button
      size="sm"
      variant="outline"
      onClick={onClick}
      bg={active ? 'lx.ink' : 'transparent'}
      color={active ? 'white' : 'lx.ink'}
      borderColor="lx.ink"
      _hover={{ bg: active ? 'lx.ink' : 'white' }}
      aria-pressed={active}
    >
      {children}
    </Button>
  );
}

FilterToggle.propTypes = {
  active: PropTypes.bool.isRequired,
  onClick: PropTypes.func.isRequired,
  children: PropTypes.node.isRequired,
};

// Launderers as a ruled list rather than a grid of cards: each row is one
// launderer, scannable top to bottom, and clicking it opens their profile
// (ratings, reviews, price list) before the student commits.
function LaundererPicker({ directory, loading, selected, onSelect }) {
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('rating');
  const [expressOnly, setExpressOnly] = useState(false);
  const [topRated, setTopRated] = useState(false);
  const [profileFor, setProfileFor] = useState(null);
  const [page, setPage] = useState(1);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = directory.filter(
      (l) =>
        l.username.toLowerCase().includes(q) &&
        (!expressOnly || l.expressSurcharge > 0) &&
        (!topRated || (l.avgRating || 0) >= 4)
    );
    const sorted = [...filtered];
    if (sortBy === 'rating') {
      sorted.sort((a, b) => (b.avgRating || 0) - (a.avgRating || 0));
    } else if (sortBy === 'priceLow') {
      sorted.sort(
        (a, b) => (a.minPrice ?? Infinity) - (b.minPrice ?? Infinity)
      );
    } else {
      sorted.sort((a, b) => a.username.localeCompare(b.username));
    }
    return sorted;
  }, [directory, search, sortBy, expressOnly, topRated]);
  const paged = paginate(visible, page, 8);

  if (loading) {
    return (
      <Center py="2rem">
        <Spinner />
      </Center>
    );
  }

  if (directory.length === 0) {
    return (
      <Text color="lx.muted" maxW="32rem">
        No launderers currently cover your hostel. Check your hostel is set on
        your profile, or try again once more launderers join.
      </Text>
    );
  }

  return (
    <Box w="100%">
      <Flex direction={{ base: 'column', md: 'row' }} gap={3} mb="0.75rem">
        <InputGroup flex={1}>
          <InputLeftElement pointerEvents="none" color="lx.muted">
            <MdSearch size={20} />
          </InputLeftElement>
          <Input
            placeholder="Search by name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </InputGroup>
        <Box w={{ base: '100%', md: '13rem' }}>
          <Dropdown
            aria-label="Sort launderers"
            value={sortBy}
            onChange={setSortBy}
            options={SORTS}
          />
        </Box>
      </Flex>
      <HStack spacing={2} mb="1rem" flexWrap="wrap">
        <FilterToggle active={topRated} onClick={() => setTopRated((v) => !v)}>
          Rated 4 and up
        </FilterToggle>
        <FilterToggle
          active={expressOnly}
          onClick={() => setExpressOnly((v) => !v)}
        >
          Offers express
        </FilterToggle>
        <Text fontSize="sm" color="lx.muted" ml="auto">
          {visible.length} of {directory.length}
        </Text>
      </HStack>

      <Box borderTop="1px solid" borderColor="lx.ink">
        {visible.length === 0 && (
          <Text py="2rem" color="lx.muted">
            No launderers match these filters.
          </Text>
        )}
        {paged.rows.map((l) => {
          const isSelected = l.username === selected;
          return (
            <Flex
              key={l.username}
              role="button"
              tabIndex={0}
              onClick={() => setProfileFor(l)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setProfileFor(l);
                }
              }}
              align="center"
              gap={{ base: 3, md: 4 }}
              py="1rem"
              px="0.75rem"
              borderBottom="1px solid"
              borderColor="lx.line"
              borderLeft="3px solid"
              borderLeftColor={isSelected ? 'lx.brand' : 'transparent'}
              bg={isSelected ? 'lx.brandTint' : 'transparent'}
              cursor="pointer"
              transition="background 0.1s"
              _hover={{ bg: isSelected ? 'lx.brandTint' : 'white' }}
              _focusVisible={{
                outline: '2px solid',
                outlineColor: 'lx.brand',
                outlineOffset: '-2px',
              }}
            >
              <Monogram name={l.username} size="2.75rem" />
              <Box flex={1} minW={0}>
                <HStack spacing={2} mb="2px">
                  <Text fontWeight={700} fontSize="1.05rem" noOfLines={1}>
                    {l.username}
                  </Text>
                  {isSelected && (
                    <Text
                      fontSize="xs"
                      fontWeight={700}
                      color="lx.brand"
                      textTransform="uppercase"
                      letterSpacing="0.08em"
                    >
                      Selected
                    </Text>
                  )}
                </HStack>
                <HStack spacing={2} fontSize="sm" color="lx.muted">
                  <Stars value={l.avgRating || 0} size={14} />
                  <Text>
                    {l.avgRating
                      ? `${l.avgRating.toFixed(1)} (${l.reviewCount})`
                      : 'New'}
                  </Text>
                  {l.expressSurcharge > 0 && <Text>· Express</Text>}
                </HStack>
                <Text fontSize="sm" color="lx.muted" noOfLines={1} mt="2px">
                  {l.serviceAreas && l.serviceAreas.length
                    ? `Collects from ${l.serviceAreas.join(', ')}`
                    : 'Collects from anywhere on campus'}
                </Text>
              </Box>
              <Box textAlign="right" flexShrink={0}>
                <Text fontSize="xs" color="lx.muted">
                  {l.itemCount ? 'from' : ''}
                </Text>
                <Text
                  fontFamily="heading"
                  fontWeight={600}
                  fontSize="1.25rem"
                  lineHeight={1.1}
                >
                  {l.itemCount ? `₹${l.minPrice}` : '—'}
                </Text>
              </Box>
              <Box display={{ base: 'none', sm: 'block' }} color="lx.muted">
                <MdChevronRight size={24} />
              </Box>
            </Flex>
          );
        })}
      </Box>

      <ClientPager
        total={visible.length}
        page={paged.page}
        onChange={setPage}
        noun="launderers"
        size={8}
      />

      <LaundererProfile
        launderer={profileFor}
        isOpen={!!profileFor}
        isSelected={!!profileFor && profileFor.username === selected}
        onClose={() => setProfileFor(null)}
        onChoose={(username) => {
          setProfileFor(null);
          onSelect(username);
        }}
      />
    </Box>
  );
}

LaundererPicker.propTypes = {
  directory: PropTypes.arrayOf(PropTypes.shape({ username: PropTypes.string })),
  loading: PropTypes.bool,
  selected: PropTypes.string,
  onSelect: PropTypes.func.isRequired,
};

LaundererPicker.defaultProps = {
  directory: [],
  loading: false,
  selected: '',
};

export default LaundererPicker;
