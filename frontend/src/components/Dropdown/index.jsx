import {
  Box,
  Flex,
  Menu,
  MenuButton,
  MenuItemOption,
  MenuList,
  MenuOptionGroup,
  Portal,
  Text,
} from '@chakra-ui/react';
import React from 'react';
import PropTypes from 'prop-types';
import { MdCheck, MdKeyboardArrowDown } from 'react-icons/md';

// The app's one dropdown.
//
// The browser's <select> opens an operating-system menu that cannot be styled
// and looks different on every platform, which is what made the forms feel
// unfinished. This is a Menu (so arrow keys, type-ahead, Escape and focus
// return come for free) dressed to match the rest of the UI.
//
// It is controlled with plain values, not events: onChange(value). The list is
// rendered in a portal so a modal's overflow cannot clip it.
function Dropdown({
  value,
  onChange,
  options,
  placeholder,
  isDisabled,
  isInvalid,
  size,
  w,
  maxMenuHeight,
  'aria-label': ariaLabel,
}) {
  const selected = options.find((o) => o.value === value);
  const height = size === 'sm' ? '2rem' : '2.5rem';

  return (
    <Menu matchWidth isLazy placement="bottom-start" autoSelect={false}>
      {({ isOpen }) => (
        <>
          <MenuButton
            type="button"
            w={w}
            minW={0}
            h={height}
            px="0.75rem"
            textAlign="left"
            bg="white"
            border="1px solid"
            borderColor={isInvalid ? 'red.500' : isOpen ? 'lx.ink' : 'lx.line'}
            borderRadius="md"
            fontSize={size === 'sm' ? 'sm' : 'md'}
            isDisabled={isDisabled}
            aria-label={ariaLabel}
            transition="border-color 0.12s"
            _hover={{ borderColor: isDisabled ? 'lx.line' : 'lx.ink' }}
            _focusVisible={{
              boxShadow: '0 0 0 2px var(--chakra-colors-lx-brand)',
            }}
            _disabled={{ opacity: 0.5, cursor: 'not-allowed', bg: 'lx.paper' }}
          >
            <Flex align="center" justify="space-between" gap={2}>
              <Text
                noOfLines={1}
                color={selected ? 'lx.ink' : 'lx.muted'}
                fontWeight={selected ? 500 : 400}
              >
                {selected ? selected.label : placeholder}
              </Text>
              <Box
                as={MdKeyboardArrowDown}
                boxSize="1.2rem"
                flexShrink={0}
                color="lx.muted"
                transform={isOpen ? 'rotate(180deg)' : 'none'}
                transition="transform 0.15s"
              />
            </Flex>
          </MenuButton>
          <Portal>
            <MenuList
              zIndex="popover"
              maxH={maxMenuHeight}
              overflowY="auto"
              p="0.25rem"
              bg="white"
              border="1px solid"
              borderColor="lx.ink"
              borderRadius="md"
              boxShadow="0 8px 24px rgba(26, 29, 31, 0.12)"
              minW={0}
            >
              <MenuOptionGroup
                type="radio"
                value={
                  value === undefined || value === null ? '' : String(value)
                }
                onChange={(next) => {
                  const match = options.find((o) => String(o.value) === next);
                  if (match) onChange(match.value);
                }}
              >
                {options.map((o) => (
                  <MenuItemOption
                    key={String(o.value)}
                    value={String(o.value)}
                    isDisabled={o.disabled}
                    borderRadius="sm"
                    fontSize={size === 'sm' ? 'sm' : 'md'}
                    py="0.45rem"
                    _hover={{ bg: 'lx.paper' }}
                    _focus={{ bg: 'lx.paper' }}
                    icon={<MdCheck />}
                    iconSpacing={2}
                    flexDirection="row-reverse"
                    justifyContent="space-between"
                    sx={{
                      '& > span:first-of-type': {
                        marginInlineEnd: 0,
                        marginInlineStart: '0.5rem',
                        color: 'var(--chakra-colors-lx-brand)',
                      },
                    }}
                    fontWeight={String(o.value) === String(value) ? 600 : 400}
                  >
                    <Box>
                      {o.label}
                      {o.hint && (
                        <Text as="span" ml={2} fontSize="xs" color="lx.muted">
                          {o.hint}
                        </Text>
                      )}
                    </Box>
                  </MenuItemOption>
                ))}
              </MenuOptionGroup>
            </MenuList>
          </Portal>
        </>
      )}
    </Menu>
  );
}

Dropdown.propTypes = {
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onChange: PropTypes.func.isRequired,
  options: PropTypes.arrayOf(
    PropTypes.shape({
      value: PropTypes.oneOfType([PropTypes.string, PropTypes.number])
        .isRequired,
      label: PropTypes.node.isRequired,
      hint: PropTypes.string,
      disabled: PropTypes.bool,
    })
  ).isRequired,
  placeholder: PropTypes.string,
  isDisabled: PropTypes.bool,
  isInvalid: PropTypes.bool,
  size: PropTypes.oneOf(['sm', 'md']),
  w: PropTypes.oneOfType([PropTypes.string, PropTypes.object]),
  maxMenuHeight: PropTypes.string,
  'aria-label': PropTypes.string,
};

Dropdown.defaultProps = {
  value: '',
  placeholder: 'Select',
  isDisabled: false,
  isInvalid: false,
  size: 'md',
  w: '100%',
  maxMenuHeight: '16rem',
  'aria-label': undefined,
};

export default Dropdown;
