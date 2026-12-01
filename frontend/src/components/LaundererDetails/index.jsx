import {
  Box,
  Button,
  Flex,
  FormControl,
  FormLabel,
  Grid,
  Icon,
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
  useMediaQuery,
  useToast,
} from '@chakra-ui/react';
import React, { useRef, useState } from 'react';
import { FaEnvelope, FaPhone, FaUser } from 'react-icons/fa';
import useAuthStore from '../Store/AuthStore';
import { updateUserDetails } from '../../utils/apis';
import { getApiErrorMessage } from '../../utils/errors';
import { useAsyncAction } from '../../hooks/useAsyncAction';

function LaundererDetails() {
  const {
    userName,
    userEmail,
    Phone,
    setUserName,
    setUserEmail,
    setUserPhone,
  } = useAuthStore((state) => ({
    userName: state.userName,
    userEmail: state.userEmail,
    Phone: state.Phone,
    setUserName: state.setUserName,
    setUserEmail: state.setUserEmail,
    setUserPhone: state.setUserPhone,
  }));
  const usernameRef = useRef(null);
  const phoneRef = useRef(null);
  const emailRef = useRef(null);

  const [isEditMode, setIsEditMode] = useState(true);
  const toast = useToast();
  const { run, isPending, busy } = useAsyncAction();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const getChangedData = (initialData, currentData) => {
    const changedData = {};
    const changedFields = [];
    // eslint-disable-next-line no-restricted-syntax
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
  };

  const handleToast = (title, description, status) => {
    toast({
      position: 'top',
      title,
      description,
      status,
      isClosable: true,
      duration: 2000,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const currentData = {
      username: usernameRef.current.value,
      phone_number: phoneRef.current.value,
      email: emailRef.current.value,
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
          case 'email':
            setUserEmail(changedData.email);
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
        'Error while updating launderer data',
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
    }, 0);
  };

  const [isLargerThan768px] = useMediaQuery('(min-width: 768px)');
  return (
    <Stack align="center" justify="center" spacing={4} pt="4rem">
      <Box
        borderRadius="1.2rem"
        px={['2rem', '3rem']}
        py={['2rem', '3rem']}
        shadow="md"
        w={['auto', 'auto', 'auto', '40rem', '40rem', '45rem']}
        mb="2rem"
        bg="#ffffff"
        border="2px solid #ce1567"
        boxShadow="0px 0px 20px 0px rgba(0, 0, 0, 0.20)"
        mx="auto"
      >
        <Flex
          align="center"
          justify={isLargerThan768px ? 'space-between' : 'center'}
          mb="1rem"
          direction={isLargerThan768px ? 'row' : 'column'}
        >
          <Text
            textAlign="center"
            color="#292929"
            fontSize={['1.5rem', '1.8rem']}
            fontWeight="100"
            mb={isLargerThan768px ? '0' : '1rem'}
          >
            User Details
          </Text>
          {isLargerThan768px && (
            <Button
              onClick={handleOpen}
              bgColor="#ce1567"
              color="#ffff"
              textAlign="center"
              width="7rem"
              _hover={{
                color: '#292929',
                bgColor: '#ce1567',
              }}
              mb="1rem"
            >
              Edit
            </Button>
          )}
        </Flex>
        <Grid templateColumns="1fr" gap={4} mb="1rem">
          <Flex align="center" mb="0.5rem">
            <Icon as={FaUser} mr="0.5rem" />
            <Text fontSize={['1rem', '1.2rem']} fontWeight="500">
              <strong>Username:</strong> {userName}
            </Text>
          </Flex>

          <Flex align="center" mb="0.5rem">
            <Icon as={FaPhone} mr="0.5rem" />
            <Text fontSize={['1rem', '1.2rem']} fontWeight="500">
              <strong>Phone:</strong> {Phone}
            </Text>
          </Flex>
          <Flex align="center" mb="0.5rem">
            <Icon as={FaEnvelope} mr="0.5rem" />
            <Text fontSize={['1rem', '1.2rem']} fontWeight="500">
              <strong>Email:</strong> {userEmail}
            </Text>
          </Flex>
        </Grid>
        {!isLargerThan768px && (
          <Button
            onClick={onOpen}
            bgColor="#ce1567"
            color="#ffff"
            textAlign="center"
            width="7rem"
            _hover={{
              color: '#292929',
              bgColor: '#ce1567',
            }}
            mt="2rem"
            mx="auto"
            display="block"
          >
            Edit
          </Button>
        )}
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
            User Details
            <Text fontSize="sm" fontWeight={400} color="gray.500">
              Your contact details, as customers see them.
            </Text>
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <form
              id="launderer-profile-form"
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
                  form="launderer-profile-form"
                  bg="#CE1567"
                  color="white"
                  _hover={{ bg: '#b50055' }}
                  isLoading={isPending('save-profile')}
                  loadingText="Saving"
                  isDisabled={busy}
                >
                  Save changes
                </Button>
              </>
            ) : (
              <Button
                bg="#CE1567"
                color="white"
                _hover={{ bg: '#b50055' }}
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

export default LaundererDetails;
