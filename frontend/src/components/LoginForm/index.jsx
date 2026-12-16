import {
  Box,
  Button,
  Center,
  Flex,
  FormControl,
  FormLabel,
  Input,
  InputGroup,
  InputRightElement,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Spinner,
  Stack,
  Text,
  useDisclosure,
  useToast,
} from '@chakra-ui/react';
import { useRef, useState } from 'react';
import { BiHide, BiShow } from 'react-icons/bi';
import { HiArrowLongRight } from 'react-icons/hi2';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { markSessionVerified } from '../ProtectedRoute';
import useAuthStore from '../Store/AuthStore';
import { login, forgotPassword } from '../../utils/apis';
import { getApiErrorMessage } from '../../utils/errors';

export default function LoginForm() {
  const [loading, setLoading] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const initialRef = useRef();
  const usernameRef = useRef(null);
  const passwordRef = useRef(null);

  const { setUser } = useAuthStore((state) => ({
    setUser: state.setUser,
  }));
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const handleToast = (title, description, status) => {
    toast({
      position: 'top',
      title,
      description,
      status,
      isClosable: true,
    });
  };
  const onSubmit = async (e) => {
    e.preventDefault();
    const credentials = {
      username: usernameRef.current.value,
      password: passwordRef.current.value,
    };

    if (!(credentials.username && credentials.password)) {
      handleToast('Incomplete Entries', 'Please fill all the fields', 'error');
      return;
    }

    setLoading(true);
    try {
      const response = await login(credentials);

      setUser({ ...response.data, username: credentials.username });
      markSessionVerified();

      handleToast('Success', 'Successfully logged in!', 'success');
      // Land on the dashboard, not the marketing page. Signing in is a
      // request to get to your account; bouncing through the landing page
      // made the app feel slow and left the user to find their own way.
      // If a guard sent them here, return them where they were going.
      const from = location.state?.from;
      navigate(from && from !== '/login' ? from : '/dashboard', {
        replace: true,
      });
      setLoading(false);
    } catch (err) {
      setLoading(false);
      handleToast('Could not log in', getApiErrorMessage(err), 'error');
    }
  };

  // Method to handle forgot password
  const handleForgotPassword = async (e) => {
    e.preventDefault();
    const email = (initialRef.current?.value || '').trim();
    if (!email) {
      handleToast('Enter your email', 'We need it to send the link', 'error');
      return;
    }
    setSendingReset(true);
    try {
      // Awaited: this used to fire the request and announce success straight
      // away, so a failed request still told the user a link was on its way.
      await forgotPassword(email);
      handleToast(
        'Check your inbox',
        'If that email has an account, a reset link is on its way',
        'success'
      );
      onClose();
    } catch (error) {
      handleToast(
        'Could not send the link',
        getApiErrorMessage(error),
        'error'
      );
    } finally {
      setSendingReset(false);
    }
  };

  return (
    <Stack align="center">
      <Text
        textAlign="center"

        fontSize={['1.7rem', '2.2rem']}
        fontWeight={500}
      >
        Log In
      </Text>
      <Flex
        direction="column"
        border="1px solid"
        borderColor="lx.line"
        bg="white"
        w={['20rem', '27rem']}
        px={['1rem', '2rem']}
        py={['1rem', '2rem']}
        borderRadius="0.6rem"
        mb="1rem"
      >
        <form onSubmit={onSubmit}>
          <Box mb={['1rem', '1.5rem']}>
            <Text mb="0.5rem" fontSize="1.1rem">
              Username
            </Text>
            <Box bg="#ffffff" borderRadius="0.6rem">
              <Input
                type="text"
                focusBorderColor="#584BAC"
                bg="white"
                id="username"
                name="username"
                autoComplete="username"
                autoFocus
                ref={usernameRef}
                placeholder="Enter your username  ..."
              />
            </Box>
          </Box>
          <Box mb="1rem">
            <Text mb="0.5rem" fontSize="1.1rem">
              Password
            </Text>
            <Box bg="#ffffff" borderRadius="0.6rem" mb={1}>
              <InputGroup>
                <Input
                  type={showPassword ? 'text' : 'password'}
                  focusBorderColor="#584BAC"
                  bg="white"
                  id="password"
                  name="password"
                  autoComplete="current-password"
                  ref={passwordRef}
                  placeholder="Enter your password..."
                />
                <InputRightElement
                  onClick={() => {
                    setShowPassword(!showPassword);
                  }}
                >
                  {showPassword ? (
                    <BiHide
                      style={{ width: '20px', height: '20px' }}
                      color="#292929"
                    />
                  ) : (
                    <BiShow
                      style={{ width: '20px', height: '20px' }}
                      color="#292929"
                    />
                  )}
                </InputRightElement>
              </InputGroup>
            </Box>
            <Button
              variant="link"
              colorScheme="brand"
              fontWeight={500}
              onClick={onOpen}
            >
              Forgot password?
            </Button>
            <Modal
              isOpen={isOpen}
              onClose={onClose}
              initialFocusRef={initialRef}
            >
              <ModalOverlay />
              <ModalContent mx={{ base: 3, md: 0 }}>
                <ModalHeader>
                  Forgot password?
                  <Text fontSize="sm" fontWeight={400} color="gray.500">
                    We’ll email you a link to choose a new one.
                  </Text>
                </ModalHeader>
                <ModalCloseButton />
                <ModalBody>
                  <form id="forgot-form" onSubmit={handleForgotPassword}>
                    <FormControl>
                      <FormLabel fontSize="sm">Email address</FormLabel>
                      <Input
                        type="email"
                        placeholder="you@example.com"
                        ref={initialRef}
                        focusBorderColor="#584BAC"
                      />
                    </FormControl>
                  </form>
                </ModalBody>
                <ModalFooter>
                  <Button variant="ghost" onClick={onClose}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    form="forgot-form"
                    bg="#584BAC"
                    color="#FFFFFF"
                    _hover={{ bg: '#473A93' }}
                    isLoading={sendingReset}
                    loadingText="Sending"
                  >
                    Send reset link
                  </Button>
                </ModalFooter>
              </ModalContent>
            </Modal>
          </Box>
          <Center>
            {loading ? (
              <Spinner />
            ) : (
              <Button
                type="submit"
                mt={['1rem', '']}
                px="2rem"
                bg="#584BAC"
                color="#FFFFFF"
                _hover={{
                  bg: '',
                }}
                rightIcon={<HiArrowLongRight color="#ffffff" size="1.5rem" />}
              >
                Log In
              </Button>
            )}
          </Center>
        </form>
      </Flex>
      <Text textAlign="center" fontSize={['1.1rem', '1.2rem']}>
        Don’t have an account?{' '}
        <span
          style={{
            color: 'var(--chakra-colors-lx-brand)',
            fontWeight: 600,
            textDecoration: 'underline',
          }}
        >
          <Link to="/signup">Register</Link>
        </span>
      </Text>
    </Stack>
  );
}
