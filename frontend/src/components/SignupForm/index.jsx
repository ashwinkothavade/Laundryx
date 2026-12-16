import {
  Box,
  Button,
  Center,
  Flex,
  Input,
  InputGroup,
  InputRightElement,
  Stack,
  Text,
  useToast,
} from '@chakra-ui/react';
import { useEffect, useRef, useState } from 'react';
import { BiHide, BiShow } from 'react-icons/bi';
import { HiArrowLongRight } from 'react-icons/hi2';
import { Link, useNavigate } from 'react-router-dom';
import Dropdown from '../Dropdown';
import useAuthStore from '../Store/AuthStore';
import { signup } from '../../utils/apis';
import { getApiErrorMessage } from '../../utils/errors';

export default function SignupForm() {
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const usernameRef = useRef(null);
  const passwordRef = useRef(null);
  const emailRef = useRef(null);
  const phoneRef = useRef(null);
  const [roleChoice, setRoleChoice] = useState('');
  const confirmPasswordRef = useRef(null);
  const { addAuth, setUserName, setUserEmail, setUserPhone, setUserRole } =
    useAuthStore((state) => ({
      addAuth: state.addAuth,
      setUserName: state.setUserName,
      setUserEmail: state.setUserEmail,
      setUserPhone: state.setUserPhone,
      setUserRole: state.setUserRole,
    }));

  const navigate = useNavigate();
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
  useEffect(() => {
    // eslint-disable-next-line
    if (loading) {
    }
  }, [loading]);

  const onSubmit = async (e) => {
    e.preventDefault();
    const credentials = {
      username: usernameRef.current.value,
      email: emailRef.current.value,
      password: passwordRef.current.value,
      role: roleChoice,
      phone_number: phoneRef.current.value,
      confirmPassword: confirmPasswordRef.current.value,
    };

    if (!(
      credentials.email &&
      credentials.password &&
      credentials.username &&
      credentials.phone_number &&
      credentials.role
    )) {
      handleToast('Incomplete Entries', 'Please enter all the fields', 'error');
      return;
    }
    if (credentials.password !== credentials.confirmPassword) {
      handleToast(
        'Password Mismatch',
        'Password and Confirm Password do not match',
        'error'
      );
      return;
    }
    setLoading(true);
    try {
      // eslint-disable-next-line
      const response = await signup(credentials);

      addAuth();
      setUserName(credentials.username);
      setUserEmail(credentials.email);
      setUserPhone(credentials.phone_number);
      setUserRole(credentials.role);
      handleToast(
        'Account Created',
        'You have successfully created an account',
        'success'
      );
      navigate('/dashboard', { replace: true });
      setLoading(false);
    } catch (err) {
      setLoading(false);
      const errorDescription = getApiErrorMessage(err);
      handleToast('Error', errorDescription, 'error');
    }
  };

  return (
    <Stack align="center">
      <Text
        textAlign="center"
        fontFamily="heading"
        fontSize={['1.7rem', '2.2rem']}
        fontWeight="600"
      >
        Register With Us
      </Text>
      <Flex
        direction="column"
        border="1px solid"
        borderColor="lx.line"
        bg="white"
        w={['20rem', '27rem']}
        px={['1rem', '2rem']}
        py={['1rem', '2rem']}
        borderRadius="4px"
        mb="1rem"
      >
        <form onSubmit={onSubmit}>
          {/* Username and Phone */}
          <Flex
            direction={{ base: 'column', sm: 'row' }}
            gap={{ base: '0', sm: '2rem' }}
          >
            <Box mb={['1rem', '1.5rem']} flex="1">
              <Text mb="0.5rem" fontSize="1.1rem">
                Username
              </Text>
              <Box bg="#ffffff" borderRadius="0.4rem">
                <Input
                  type="text"
                  focusBorderColor="#0B5D57"
                  bg="white"
                  id="username"
                  name="username"
                  autoComplete="username"
                  ref={usernameRef}
                  placeholder="Name..."
                />
              </Box>
            </Box>
            <Box mb={['1rem', '1.5rem']} flex="1">
              <Text mb="0.5rem" fontSize="1.1rem">
                Phone
              </Text>
              <Box bg="#ffffff" borderRadius="0.4rem">
                <Input
                  type="text"
                  focusBorderColor="#0B5D57"
                  bg="white"
                  id="phone_number"
                  name="phone_number"
                  ref={phoneRef}
                  placeholder="Phone..."
                />
              </Box>
            </Box>
          </Flex>
          {/* Email */}
          <Box mb={['1rem', '1.5rem']}>
            <Text mb="0.5rem" fontSize="1.1rem">
              Email
            </Text>
            <Box bg="#ffffff" borderRadius="0.4rem">
              <Input
                type="email"
                focusBorderColor="#0B5D57"
                bg="white"
                id="email"
                name="email"
                autoComplete="email"
                ref={emailRef}
                placeholder="Email..."
              />
            </Box>
          </Box>
          {/* Password */}
          <Box mb={['1rem', '1.5rem']}>
            <Text mb="0.5rem" fontSize="1.1rem">
              Password
            </Text>
            <Box bg="#ffffff" borderRadius="0.4rem">
              <InputGroup>
                <Input
                  type={showPassword ? 'text' : 'password'}
                  focusBorderColor="#0B5D57"
                  bg="white"
                  id="password"
                  name="password"
                  autoComplete="new-password"
                  ref={passwordRef}
                  placeholder="Password..."
                />
                <InputRightElement
                  onClick={() => {
                    setShowPassword(!showPassword);
                  }}
                >
                  {showPassword ? (
                    <BiHide
                      style={{ width: '20px', height: '20px' }}
                      color="#1A1D1F"
                    />
                  ) : (
                    <BiShow
                      style={{ width: '20px', height: '20px' }}
                      color="#1A1D1F"
                    />
                  )}
                </InputRightElement>
              </InputGroup>
            </Box>
          </Box>
          {/* Confirm Password */}
          <Box mb={['1rem', '1.5rem']}>
            <Text mb="0.5rem" fontSize="1.1rem">
              Confirm Password
            </Text>
            <Box bg="#ffffff" borderRadius="0.4rem">
              <InputGroup>
                <Input
                  type={showConfirmPassword ? 'text' : 'password'}
                  focusBorderColor="#0B5D57"
                  bg="white"
                  id="confirmPassword"
                  name="confirmPassword"
                  ref={confirmPasswordRef}
                  placeholder="Confirm Password..."
                />
                <InputRightElement
                  onClick={() => {
                    setShowConfirmPassword(!showConfirmPassword);
                  }}
                >
                  {showConfirmPassword ? (
                    <BiHide
                      style={{ width: '20px', height: '20px' }}
                      color="#1A1D1F"
                    />
                  ) : (
                    <BiShow
                      style={{ width: '20px', height: '20px' }}
                      color="#1A1D1F"
                    />
                  )}
                </InputRightElement>
              </InputGroup>
            </Box>
          </Box>
          <Box mb={['1rem', '1.5rem']}>
            <Text mb="0.5rem" fontSize="1.1rem">
              Select Role
            </Text>
            <Box bg="#ffffff" borderRadius="0.4rem">
              <Dropdown
                placeholder="Select role"
                value={roleChoice}
                onChange={setRoleChoice}
                options={[
                  { value: 'launderer', label: 'Launderer' },
                  { value: 'customer', label: 'Customer' },
                ]}
              />
            </Box>
          </Box>
          <Center>
            {loading ? (
              <Button isLoading loadingText="Logging In...">
                Create Account
              </Button>
            ) : (
              <Button
                type="submit"
                letterSpacing={1}
                mt={['1rem', '']}
                px="2rem"
                fontSize="1rem"
                bg="#0B5D57"
                color="white"
                _hover={{
                  bg: '',
                }}
                rightIcon={<HiArrowLongRight color="#ffffff" size="1.5rem" />}
              >
                Create Account
              </Button>
            )}
          </Center>
        </form>
      </Flex>
      <Text textAlign="center" fontSize={['1.1rem', '1.2rem']}>
        Already have an account?{' '}
        <span
          style={{
            color: 'var(--chakra-colors-lx-brand)',
            fontWeight: 600,
            textDecoration: 'underline',
          }}
        >
          <Link to="/login">Log In</Link>
        </span>
      </Text>
    </Stack>
  );
}
