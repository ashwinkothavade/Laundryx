import {
  Box,
  Button,
  Flex,
  FormControl,
  FormLabel,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Stack,
  Text,
  useDisclosure,
  useToast,
} from '@chakra-ui/react';
import React, { useRef, useState } from 'react';
import { Monogram } from '../LaundererProfile';
import useAuthStore from '../Store/AuthStore';
import { updateUserDetails } from '../../utils/apis';
import { getApiErrorMessage } from '../../utils/errors';
import { useAsyncAction } from '../../hooks/useAsyncAction';

function StudentDetails() {
  const {
    userName,
    userEmail,
    Phone,
    userHostel,
    userRoomNumber,
    userRollNumber,
    setUserName,
    setUserEmail,
    setUserPhone,
    setUserRoomNumber,
    setUserHostel,
    setUserRollNumber,
  } = useAuthStore((state) => ({
    userName: state.userName,
    userEmail: state.userEmail,
    Phone: state.Phone,
    userHostel: state.userHostel,
    userRoomNumber: state.userRoomNumber,
    userRollNumber: state.userRollNumber,
    setUserName: state.setUserName,
    setUserEmail: state.setUserEmail,
    setUserPhone: state.setUserPhone,
    setUserRoomNumber: state.setUserRoomNumber,
    setUserHostel: state.setUserHostel,
    setUserRollNumber: state.setUserRollNumber,
  }));

  const getChangedData = (initialData, currentData) => {
    const changedData = {};
    const changedFields = [];
    // eslint-disable-next-line
    for (const key in currentData) {
      if (currentData[key] !== initialData[key]) {
        changedData[key] = currentData[key];
        changedFields.push(key);
      }
    }
    return { changedData, changedFields };
  };

  const initialData = {
    username: userName,
    phone_number: Phone,
    email: userEmail,
    password: '',
    hostel: userHostel,
    room_number: userRoomNumber,
    roll_number: userRollNumber,
  };

  const usernameRef = useRef(null);
  const phoneRef = useRef(null);
  const emailRef = useRef(null);
  const hostelRef = useRef(null);
  const roomRef = useRef(null);
  const rollRef = useRef(null);

  const [isEditMode, setIsEditMode] = useState(true);
  const toast = useToast();
  const { run, isPending, busy } = useAsyncAction();
  const { isOpen, onOpen, onClose } = useDisclosure();

  const handleToast = (title, description, status) => {
    toast({
      position: 'top',
      title,
      description,
      status,
      isClosable: true,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const currentData = {
      username: usernameRef.current.value,
      phone_number: phoneRef.current.value,
      email: emailRef.current.value,
      hostel: hostelRef.current.value,
      room_number: roomRef.current.value,
      roll_number: rollRef.current.value,
    };
    const { changedData, changedFields } = getChangedData(
      initialData,
      currentData
    );
    if (changedFields.length === 0) {
      handleToast('No changes made', '', 'info');
      return;
    }
    try {
      // eslint-disable-next-line no-unused-vars
      const response = await updateUserDetails(changedData);

      changedFields.forEach((field) => {
        switch (field) {
          case 'username':
            setUserName(changedData.username);
            break;
          case 'phone_number':
            setUserPhone(changedData.phone_number);
            break;
          case 'hostel':
            setUserHostel(changedData.hostel);
            break;
          case 'email':
            setUserEmail(changedData.email);
            break;
          case 'room_number':
            setUserRoomNumber(changedData.room_number);
            break;
          case 'roll_number':
            setUserRollNumber(changedData.roll_number);
            break;
          default:
            break;
        }
      });
      handleToast('Updated', 'Customer details updated', 'success');
      setIsEditMode(false);
    } catch (err) {
      const errorDescription = getApiErrorMessage(err);
      handleToast(
        'Error while updating customer data',
        errorDescription,
        'error'
      );
    }
  };

  const handleOpen = () => {
    onOpen();
    setTimeout(() => {
      if (usernameRef.current) usernameRef.current.value = userName || '';
      if (phoneRef.current) phoneRef.current.value = Phone || '';
      if (emailRef.current) emailRef.current.value = userEmail || '';
      if (hostelRef.current) hostelRef.current.value = userHostel || '';
      if (roomRef.current) roomRef.current.value = userRoomNumber || '';
      if (rollRef.current) rollRef.current.value = userRollNumber || '';
    }, 0);
  };

  return (
    <Stack align="center" pt="4rem" px="1rem">
      <Box
        w="100%"
        maxW="38rem"
        mb="2rem"
        bg="white"
        border="1px solid"
        borderColor="lx.line"
        borderRadius="4px"
        p={{ base: '1.25rem', md: '2rem' }}
      >
        <Flex align="center" gap="1rem" mb="1.25rem">
          <Monogram name={userName} size="3.5rem" />
          <Box flex="1" minW={0}>
            <Text fontFamily="heading" fontSize="1.6rem" lineHeight="1.1">
              {userName}
            </Text>
            <Text fontSize="sm" color="lx.muted">
              Customer account
            </Text>
          </Box>
          <Button variant="outline" onClick={handleOpen}>
            Edit
          </Button>
        </Flex>
        <Box>
          <Flex
            key="Username"
            justify="space-between"
            gap={4}
            py="0.85rem"
            borderTop="1px solid"
            borderColor="lx.line"
          >
            <Text
              fontSize="xs"
              letterSpacing="0.08em"
              textTransform="uppercase"
              color="lx.muted"
              pt="0.2rem"
            >
              Username
            </Text>
            <Text fontWeight={500} textAlign="right" wordBreak="break-word">
              {userName}
            </Text>
          </Flex>
          <Flex
            key="Phone"
            justify="space-between"
            gap={4}
            py="0.85rem"
            borderTop="1px solid"
            borderColor="lx.line"
          >
            <Text
              fontSize="xs"
              letterSpacing="0.08em"
              textTransform="uppercase"
              color="lx.muted"
              pt="0.2rem"
            >
              Phone
            </Text>
            <Text fontWeight={500} textAlign="right" wordBreak="break-word">
              {Phone}
            </Text>
          </Flex>
          <Flex
            key="Email"
            justify="space-between"
            gap={4}
            py="0.85rem"
            borderTop="1px solid"
            borderColor="lx.line"
          >
            <Text
              fontSize="xs"
              letterSpacing="0.08em"
              textTransform="uppercase"
              color="lx.muted"
              pt="0.2rem"
            >
              Email
            </Text>
            <Text fontWeight={500} textAlign="right" wordBreak="break-word">
              {userEmail}
            </Text>
          </Flex>
          <Flex
            key="Hostel"
            justify="space-between"
            gap={4}
            py="0.85rem"
            borderTop="1px solid"
            borderColor="lx.line"
          >
            <Text
              fontSize="xs"
              letterSpacing="0.08em"
              textTransform="uppercase"
              color="lx.muted"
              pt="0.2rem"
            >
              Hostel
            </Text>
            <Text fontWeight={500} textAlign="right" wordBreak="break-word">
              {userHostel}
            </Text>
          </Flex>
          <Flex
            key="Roll number"
            justify="space-between"
            gap={4}
            py="0.85rem"
            borderTop="1px solid"
            borderColor="lx.line"
          >
            <Text
              fontSize="xs"
              letterSpacing="0.08em"
              textTransform="uppercase"
              color="lx.muted"
              pt="0.2rem"
            >
              Roll number
            </Text>
            <Text fontWeight={500} textAlign="right" wordBreak="break-word">
              {userRollNumber}
            </Text>
          </Flex>
          <Flex
            key="Room"
            justify="space-between"
            gap={4}
            py="0.85rem"
            borderTop="1px solid"
            borderColor="lx.line"
          >
            <Text
              fontSize="xs"
              letterSpacing="0.08em"
              textTransform="uppercase"
              color="lx.muted"
              pt="0.2rem"
            >
              Room
            </Text>
            <Text fontWeight={500} textAlign="right" wordBreak="break-word">
              {userRoomNumber}
            </Text>
          </Flex>
          <Box borderTop="1px solid" borderColor="lx.line" />
        </Box>
      </Box>

      <Modal
        isOpen={isOpen}
        onClose={onClose}
        isCentered
        size="md"
        scrollBehavior="inside"
      >
        <ModalOverlay />
        <ModalContent mx={{ base: 3, md: 0 }}>
          <ModalHeader>
            Customer Details
            <Text fontSize="sm" fontWeight={400} color="gray.500">
              Keep your contact and hostel details up to date so launderers can
              reach you.
            </Text>
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <form
              id="student-profile-form"
              onSubmit={(e) => {
                e.preventDefault();
                run('save-profile', () => handleSubmit(e));
              }}
            >
              <Stack spacing={4}>
                <FormControl id="username" isRequired>
                  <FormLabel>Username</FormLabel>
                  <Input
                    type="text"
                    name="username"
                    ref={usernameRef}
                    isDisabled={!isEditMode}
                  />
                </FormControl>

                <FormControl id="phone" isRequired>
                  <FormLabel>Phone</FormLabel>
                  <Input
                    type="tel"
                    name="phone_number"
                    ref={phoneRef}
                    isDisabled={!isEditMode}
                  />
                </FormControl>
                <FormControl id="email" isRequired>
                  <FormLabel>Email</FormLabel>
                  <Input
                    type="email"
                    name="email"
                    ref={emailRef}
                    isDisabled={!isEditMode}
                  />
                </FormControl>
                <FormControl id="hostel" isRequired>
                  <FormLabel>Hostel</FormLabel>
                  <Input
                    type="text"
                    name="hostel"
                    ref={hostelRef}
                    isDisabled={!isEditMode}
                  />
                </FormControl>

                <FormControl id="roll" isRequired>
                  <FormLabel>Roll Number</FormLabel>
                  <Input
                    type="text"
                    name="roll_number"
                    ref={rollRef}
                    isDisabled={!isEditMode}
                  />
                </FormControl>
                <FormControl id="room" isRequired>
                  <FormLabel>Room</FormLabel>
                  <Input
                    type="text"
                    name="room_number"
                    ref={roomRef}
                    isDisabled={!isEditMode}
                  />
                </FormControl>
              </Stack>
            </form>
          </ModalBody>

          <ModalFooter>
            <Button variant="ghost" onClick={onClose}>
              Close
            </Button>
            {isEditMode ? (
              <>
                <Button variant="outline" onClick={() => setIsEditMode(false)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  form="student-profile-form"
                  bg="#0B5D57"
                  color="white"
                  _hover={{ bg: '#084A45' }}
                  isLoading={isPending('save-profile')}
                  loadingText="Saving"
                  isDisabled={busy}
                >
                  Save changes
                </Button>
              </>
            ) : (
              <Button
                bg="#0B5D57"
                color="white"
                _hover={{ bg: '#084A45' }}
                onClick={() => setIsEditMode(true)}
              >
                Edit details
              </Button>
            )}
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Stack>
  );
}

export default StudentDetails;
