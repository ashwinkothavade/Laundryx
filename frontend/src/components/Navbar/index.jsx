import {
  Avatar,
  Badge,
  Box,
  Button,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerContent,
  DrawerHeader,
  DrawerOverlay,
  Flex,
  IconButton,
  List,
  ListIcon,
  ListItem,
  Menu,
  MenuButton,
  MenuItem,
  MenuList,
  Spacer,
  Text,
  useDisclosure,
  AlertDialog,
  AlertDialogBody,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogOverlay,
  useToast,
} from '@chakra-ui/react';
import React, { useEffect, useRef, useState } from 'react';
import { BiBell, BiLogOut, BiUserCheck, BiUserPlus } from 'react-icons/bi';
import { GiHamburgerMenu } from 'react-icons/gi';
import { IoIosClose } from 'react-icons/io';
import { Link, useNavigate } from 'react-router-dom';
import useAuthStore from '../Store/AuthStore';
import useOrderStore from '../Store/OrderStore';
import { deleteNotif, fetchNotifs, logout } from '../../utils/apis';
import { getApiErrorMessage } from '../../utils/errors';

function Navbar() {
  const {
    isAuth,
    removeAuth,
    userName,
    userNotifications,
    unreadCount,
    updateUserNotifications,
    clearUserNotifications,
    removeUserNotification,
    setUnreadCount,
    setUserRole,
    setUserName,
    setUserPhone,
    setUserEmail,
    setUserHostel,
    setUserRoomNumber,
    setUserRollNumber,
  } = useAuthStore((state) => ({
    isAuth: state.isAuth,
    userName: state.userName,
    userNotifications: state.userNotifications,
    unreadCount: state.unreadCount,
    updateUserNotifications: state.updateUserNotifications,
    clearUserNotifications: state.clearUserNotifications,
    removeUserNotification: state.removeUserNotification,
    setUnreadCount: state.setUnreadCount,
    addAuth: state.addAuth,
    removeAuth: state.removeAuth,
    setUserName: state.setUserName,
    setUserRole: state.setUserRole,
    setUserEmail: state.setUserEmail,
    setUserPhone: state.setUserPhone,
    setUserHostel: state.setUserHostel,
    setUserRoomNumber: state.setUserRoomNumber,
    setUserRollNumber: state.setUserRollNumber,
  }));
  const { isOpen, onOpen, onClose } = useDisclosure();

  // Signing out is easy to hit by accident — the control sits next to the
  // notification bell and the account menu — and it throws away an
  // in-progress order draft along with the session.
  const confirmLogout = useDisclosure();
  const cancelLogoutRef = useRef(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const response = await fetchNotifs();
        // An empty list still has to overwrite what is stored, or notifications
        // the server has since removed keep showing from the persisted copy.
        updateUserNotifications(response.data.notifications || []);
        setUnreadCount(response.data.unreadCount || 0);
      } catch (error) {
        console.error('Error fetching notifications', error);
      }
    };

    if (isAuth) {
      fetchNotifications();
    }
  }, [isAuth, updateUserNotifications, setUnreadCount]);

  // Clearing the client's idea of the session. The server also expires the
  // cookie, but the user asked to leave, so this happens either way.
  const clearSession = () => {
    removeAuth();
    clearUserNotifications();
    setUnreadCount(0);
    // The cart, chosen launderer and addresses belong to the account that
    // built them; the next login in this tab must not inherit them.
    useOrderStore.getState().clearSchedule();
    useOrderStore.getState().clearItems();
    setUserName(null);
    setUserRole(null);
    setUserEmail(null);
    setUserPhone(null);
    setUserHostel(null);
    setUserRoomNumber(null);
    setUserRollNumber(null);
  };

  const logOut = async () => {
    setLoggingOut(true);
    try {
      await logout();
      toast({
        title: 'Signed out',
        status: 'success',
        duration: 2000,
        isClosable: true,
        position: 'top',
      });
    } catch (err) {
      // A failure here means the cookie may still be live on the server, but
      // refusing to sign out locally would strand the user on a session they
      // asked to end. Clear it anyway and say what happened, rather than the
      // previous blanket "Unauthorized" — which was also shown when the
      // server was simply unreachable.
      toast({
        title: 'Signed out on this device',
        description: getApiErrorMessage(
          err,
          'We could not reach the server to end the session everywhere.'
        ),
        status: 'warning',
        duration: 4000,
        isClosable: true,
        position: 'top',
      });
    } finally {
      clearSession();
      setLoggingOut(false);
      confirmLogout.onClose();
      navigate('/');
    }
  };

  const deleteNotification = async (n) => {
    try {
      const response = await deleteNotif(n._id);

      if (response.status === 200) {
        // The store setter takes a plain value, not an updater function.
        // Only an unread notification was counted in the badge.
        setUnreadCount(Math.max(0, unreadCount - (n.read ? 0 : 1)));
        removeUserNotification(n._id);
      }
    } catch (err) {
      console.error('Error deleting notification', err);
    }
  };

  return (
    <Flex
      align="center"
      w="100%"
      position="fixed"
      top="0%"
      h={['50px', '55px', '70px']}
      boxShadow="none"
      pr={['15px', '30px']}
      bgColor="lx.paper"
      borderBottom="1px solid"
      borderColor="lx.line"
      zIndex="1"
    >
      <Link to={isAuth ? '/dashboard' : '/'}>
        <Text
          color="lx.brand"
          fontWeight="800"
          fontSize={['1.5rem', '1.7rem', '2rem', '2.2rem']}
          ml={['20px', '30px', '40px', '50px']}
        >
          LaundriX
        </Text>
      </Link>
      <Spacer />
      <Flex display={{ base: 'none', md: 'block' }}>
        {isAuth ? (
          <Flex justify="center" align="center" gap="1.5rem">
            <Menu>
              <MenuButton
                as={Button}
                aria-label={
                  unreadCount > 0
                    ? `Notifications, ${unreadCount} unread`
                    : 'Notifications'
                }
                borderRadius="0.6rem"
                variant="ghost"
                cursor="pointer"
                position="relative"
              >
                <BiBell
                  className={unreadCount > 0 ? 'bell-icon' : ''}
                  size={28}
                  color="#584BAC"
                  _hover={{
                    color: '#584BAC',
                  }}
                />
                {unreadCount > 0 && (
                  <Badge
                    colorScheme="red"
                    borderRadius="full"
                    position="absolute"
                    top="0"
                    right="0"
                    fontSize="0.8rem"
                    p="0.2rem 0.4rem"
                  >
                    {unreadCount}
                  </Badge>
                )}
              </MenuButton>
              <MenuList
                border="2px solid #584BAC"
                borderRadius="0.6rem"
                p="1rem"
              >
                {userNotifications.length > 0 ? (
                  <List spacing={3}>
                    {userNotifications.map((notification) => (
                      <ListItem key={notification._id}>
                        <Flex align="center">
                          <ListIcon as={BiBell} color="#584BAC" />
                          {notification.message}
                          <Button
                            aria-label="Dismiss notification"
                            size="md"
                            ml="auto"
                            onClick={() => deleteNotification(notification)}
                            sx={{
                              display: 'flex',
                              alignItems: 'center',
                              padding: '4px 8px',
                              borderRadius: 8,
                              border: 'none',
                              backgroundColor: 'transparent',
                            }}
                          >
                            <IoIosClose color="red" />
                          </Button>
                        </Flex>
                      </ListItem>
                    ))}
                  </List>
                ) : (
                  <MenuItem>No notifications</MenuItem>
                )}
              </MenuList>
            </Menu>
            <Flex align="center" gap="0.6rem">
              <Avatar name={userName} size="sm" bg="lx.brand" color="white" />
              <Text color="lx.ink" fontWeight="600">
                {userName}
              </Text>
            </Flex>
            <Button
              colorScheme="gray"
              borderRadius="0.6rem"
              fontSize="1.1rem"
              px="2rem"
              color="#584BAC"
              _hover={{
                bg: '#F3EFFA',
                color: '#584BAC',
              }}
              onClick={confirmLogout.onOpen}
            >
              Log Out
            </Button>
          </Flex>
        ) : (
          <Flex>
            <Button
              variant="ghost"
              borderRadius="0.6rem"
              fontSize="1.1rem"
              px="2rem"
              color="#584BAC"
              onClick={() => navigate('/login')}
            >
              Log In
            </Button>
            <Button
              bg="#584BAC"
              color="#ffffff"
              fontSize="1.1rem"
              px="2rem"
              ml="1.5rem"
              _hover={{ bg: '#473A93' }}
              onClick={() => navigate('/signup')}
            >
              Sign Up
            </Button>
          </Flex>
        )}
      </Flex>

      {/* For Phone Viewport */}
      <Flex display={{ base: 'block', md: 'none' }}>
        <Menu>
          <MenuButton
            as={IconButton}
            aria-label="Options"
            border="none"
            icon={<GiHamburgerMenu size={30} color="#584BAC" />}
            variant="outline"
            bg="transparent"
          />
          {isAuth ? (
            <MenuList fontSize="1.1rem">
              <MenuItem
                icon={
                  <Box position="relative">
                    <BiBell
                      className={unreadCount > 0 ? 'bell-icon' : ''}
                      size={24}
                      color="#584BAC"
                      _hover={{
                        color: '#584BAC',
                      }}
                    />
                    {unreadCount > 0 && (
                      <Badge
                        colorScheme="red"
                        borderRadius="full"
                        position="absolute"
                        top="-1"
                        right="-1"
                      >
                        {unreadCount}
                      </Badge>
                    )}
                  </Box>
                }
                onClick={onOpen}
              >
                Notifications
              </MenuItem>

              <Drawer isOpen={isOpen} placement="left" onClose={onClose}>
                <DrawerOverlay />
                <DrawerContent>
                  <DrawerCloseButton />
                  <DrawerHeader>Notifications</DrawerHeader>

                  <DrawerBody>
                    {userNotifications.length > 0 ? (
                      <List spacing={3}>
                        {userNotifications.map((notification) => (
                          <ListItem key={notification._id}>
                            <Flex align="center">
                              <ListIcon as={BiBell} color="#584BAC" />
                              {notification.message}
                              <Button
                                aria-label="Dismiss notification"
                                size="md"
                                ml="auto"
                                onClick={() => deleteNotification(notification)}
                                sx={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  padding: '4px 8px',
                                  borderRadius: 8,
                                  border: 'none',
                                  backgroundColor: 'transparent',
                                }}
                              >
                                <IoIosClose color="red" />
                              </Button>
                            </Flex>
                          </ListItem>
                        ))}
                      </List>
                    ) : (
                      <MenuItem>No notifications</MenuItem>
                    )}
                  </DrawerBody>
                </DrawerContent>
              </Drawer>

              <MenuItem
                icon={<BiLogOut size={24} color="#584BAC" />}
                onClick={confirmLogout.onOpen}
              >
                Logout
              </MenuItem>
            </MenuList>
          ) : (
            <MenuList>
              <MenuItem
                icon={<BiUserCheck size={24} color="#584BAC" />}
                onClick={() => navigate('/login')}
              >
                Log In
              </MenuItem>
              <MenuItem
                icon={<BiUserPlus size={24} color="#584BAC" />}
                onClick={() => navigate('/signup')}
              >
                Sign Up
              </MenuItem>
            </MenuList>
          )}
        </Menu>
      </Flex>
      <AlertDialog
        isOpen={confirmLogout.isOpen}
        leastDestructiveRef={cancelLogoutRef}
        onClose={confirmLogout.onClose}
        isCentered
      >
        <AlertDialogOverlay>
          <AlertDialogContent mx="1rem">
            <AlertDialogHeader fontSize="lg" fontWeight="bold">
              Sign out of LaundriX?
            </AlertDialogHeader>
            <AlertDialogBody>
              {userName ? `You are signed in as ${userName}. ` : ''}
              Any order you have started but not placed will be lost.
            </AlertDialogBody>
            <AlertDialogFooter gap={3}>
              <Button
                ref={cancelLogoutRef}
                onClick={confirmLogout.onClose}
                isDisabled={loggingOut}
              >
                Stay signed in
              </Button>
              <Button
                bg="#584BAC"
                color="white"
                _hover={{ bg: '#B3261E' }}
                onClick={logOut}
                isLoading={loggingOut}
                loadingText="Signing out"
              >
                Sign out
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Flex>
  );
}

export default Navbar;
