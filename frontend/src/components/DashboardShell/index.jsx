import {
  Box,
  Button,
  Flex,
  HStack,
  IconButton,
  Text,
  Tooltip,
} from '@chakra-ui/react';
import { MdChevronLeft, MdChevronRight } from 'react-icons/md';
import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { Helmet } from 'react-helmet-async';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import Navbar from '../Navbar';

const BRAND = '#0B5D57';
const ACCENT = '#0B5D57';

// The chrome every role's dashboard shares: the navbar, a section list, and
// the panel for the selected section.
//
// The section lives in the URL (/dashboard/<key>) rather than in component
// state. As local state it could not be linked to, bookmarked, or returned to
// with the back button — the back button left the dashboard entirely, which
// is most of why moving around the app felt like guesswork.
function DashboardShell({ title, tabs, banner }) {
  const { tab } = useParams();
  const navigate = useNavigate();
  // Remembered across visits: a user who collapses the rail wants it that way
  // next time, not reopened on every page load.
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('lx-sidebar') === 'collapsed';
    } catch (e) {
      return false;
    }
  });
  const toggle = () => {
    setCollapsed((c) => {
      try {
        localStorage.setItem('lx-sidebar', c ? 'open' : 'collapsed');
      } catch (e) {
        // storage blocked; the choice just won't persist
      }
      return !c;
    });
  };
  const railW = collapsed ? '4.5rem' : '15rem';

  const current = tabs.findIndex((t) => t.key === tab);
  // An unknown or missing section resolves to the first one, replacing the
  // history entry so Back doesn't bounce off the bad URL.
  if (current === -1) {
    return <Navigate to={`/dashboard/${tabs[0].key}`} replace />;
  }
  const active = tabs[current];

  return (
    <>
      <Helmet>
        <title>{`LaundriX - ${active.label}`}</title>
        <meta name="description" content={`${active.label} on LaundriX`} />
      </Helmet>
      <Navbar />
      <Flex direction={{ base: 'column', md: 'row' }}>
        <Box
          position={{ base: 'sticky', md: 'fixed' }}
          top={{ base: '50px', md: '70px' }}
          left={0}
          bottom={{ base: 'auto', md: 0 }}
          w={{ base: '100%', md: railW }}
          transition="width 0.18s ease"
          overflow="hidden"
          bg="white"
          zIndex={1}
          boxShadow={{
            base: '0px 2px 3px lightgray',
            md: '1px 0 3px lightgray',
          }}
          px={{ base: '0.75rem', md: collapsed ? '0.75rem' : '1.25rem' }}
          py={{ base: '0.5rem', md: '1.5rem' }}
          mt={{ base: '50px', xs: '55px', sm: '70px', md: 0 }}
        >
          <Flex
            display={{ base: 'none', md: 'flex' }}
            align="center"
            justify={collapsed ? 'center' : 'space-between'}
            mb="1rem"
          >
            {!collapsed && (
              <Text
                fontWeight={700}
                fontSize="0.75rem"
                letterSpacing="0.08em"
                textTransform="uppercase"
                color="lx.muted"
                noOfLines={1}
              >
                {title}
              </Text>
            )}
            <IconButton
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              icon={
                collapsed ? (
                  <MdChevronRight size={20} />
                ) : (
                  <MdChevronLeft size={20} />
                )
              }
              size="sm"
              variant="ghost"
              colorScheme="gray"
              onClick={toggle}
            />
          </Flex>
          {/* Wraps on a phone rather than scrolling sideways. A section that
              sits off the edge of the screen, with nothing to say it is
              there, is a section nobody finds. */}
          <Flex
            direction={{ base: 'row', md: 'column' }}
            wrap={{ base: 'wrap', md: 'nowrap' }}
            align={{ base: 'center', md: 'stretch' }}
            gap={{ base: 2, md: 1 }}
          >
            {tabs.map((t, index) => {
              const isActive = index === current;
              return (
                <Tooltip
                  key={t.key}
                  label={t.label}
                  placement="right"
                  isDisabled={!collapsed}
                  hasArrow
                >
                  <Button
                    onClick={() => navigate(`/dashboard/${t.key}`)}
                    aria-current={isActive ? 'page' : undefined}
                    flexShrink={0}
                    size={{ base: 'sm', md: 'md' }}
                    justifyContent={{
                      base: 'flex-start',
                      md: collapsed ? 'center' : 'flex-start',
                    }}
                    aria-label={t.label}
                    variant="ghost"
                    borderRadius="0.5rem"
                    fontWeight={isActive ? 600 : 500}
                    color={isActive ? 'white' : 'gray.600'}
                    bgColor={isActive ? ACCENT : 'transparent'}
                    _hover={{
                      bgColor: isActive ? '#084A45' : 'gray.100',
                      color: isActive ? 'white' : BRAND,
                    }}
                  >
                    <HStack spacing={2}>
                      <Box as={t.icon} size={18} />
                      <Text
                        fontSize="0.95rem"
                        display={{
                          base: 'block',
                          md: collapsed ? 'none' : 'block',
                        }}
                      >
                        {t.label}
                      </Text>
                    </HStack>
                  </Button>
                </Tooltip>
              );
            })}
          </Flex>
        </Box>

        <Box
          w="100%"
          minW={0}
          pl={{ base: '1rem', md: collapsed ? '5.5rem' : '16rem' }}
          transition="padding 0.18s ease"
          pr={{ base: '1rem', md: '2rem' }}
          pt={{ base: '1.5rem', md: '6rem' }}
        >
          {banner}
          <Box mt={banner ? '1rem' : 0}>{active.render()}</Box>
        </Box>
      </Flex>
    </>
  );
}

DashboardShell.propTypes = {
  title: PropTypes.string,
  tabs: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      icon: PropTypes.elementType.isRequired,
      render: PropTypes.func.isRequired,
    })
  ).isRequired,
  banner: PropTypes.node,
};

DashboardShell.defaultProps = { title: 'Dashboard', banner: null };

export default DashboardShell;
