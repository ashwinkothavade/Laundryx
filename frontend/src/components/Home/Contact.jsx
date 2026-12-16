import {
  Box,
  Button,
  FormControl,
  FormLabel,
  Input,
  Text,
  Textarea,
  useToast,
} from '@chakra-ui/react';
import { DotLottiePlayer } from '@dotlottie/react-player';
import '@dotlottie/react-player/dist/index.css';
import emailjs from '@emailjs/browser';
import React, { useRef, useState } from 'react';
import { HiArrowLongRight } from 'react-icons/hi2';

function ContactSection() {
  // eslint-disable-next-line no-unused-vars
  const [errors, setErrors] = useState({});
  const senderNameRef = useRef();
  const senderMailRef = useRef();
  const messageRef = useRef();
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

  const handleClick = () => {
    const senderName = senderNameRef.current.value;
    const senderMail = senderMailRef.current.value;
    const message = messageRef.current.value;

    const newErrors = {};
    if (!senderName) {
      newErrors.senderName = 'Name is required';
    }
    if (!senderMail) {
      newErrors.senderMail = 'Email is required';
    }
    if (!message) {
      newErrors.message = 'Message is required';
    }
    setErrors(newErrors);

    if (Object.keys(newErrors).length === 0) {
      const templateParams = {
        from_name: senderName,
        from_email: senderMail,
        to_name: 'Laundrix',
        message,
      };

      const serviceId = import.meta.env.VITE_EMAILJS_SERVICE_ID;
      const templateId = import.meta.env.VITE_EMAILJS_TEMPLATE_ID;
      const publicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY;

      emailjs
        .send(serviceId, templateId, templateParams, publicKey)
        .then(() => {
          handleToast('Your email has been sent successfully.', '', 'success');
        })
        .catch((error) => {
          handleToast('Error sending mail!', error, 'error');
        });
    } else {
      const errorMessages = Object.values(newErrors).join(', ');
      handleToast('Cannot send mail!', errorMessages, 'error');
    }
  };

  return (
    <Box
      id="contact"
      maxW="72rem"
      mx="auto"
      px={{ base: '1.25rem', md: '2rem' }}
      py={{ base: '3rem', md: '5rem' }}
      display="grid"
      gridTemplateColumns={{ base: '1fr', md: '1fr 1.3fr' }}
      gap={{ base: '2rem', md: '4rem' }}
    >
      <Box>
        <Text
          as="h2"
          fontWeight={700}
          fontSize={{ base: '2rem', md: '2.6rem' }}
          lineHeight={1.1}
          mb="1rem"
        >
          Question, feedback
          <br />
          or something broken?
        </Text>
        <Text color="lx.muted" maxW="22rem">
          Write to us and a person will reply. If it is about an order, include
          the order number from your order list.
        </Text>
        <Box
          h="16rem"
          maxW="22rem"
          mt="1.5rem"
          display={{ base: 'none', md: 'block' }}
        >
          <DotLottiePlayer src="/Contact.lottie" autoplay loop />
        </Box>
      </Box>
      <Box>
        <Box
          display="grid"
          gridTemplateColumns={{ base: '1fr', sm: '1fr 1fr' }}
          gap="1.5rem"
          mb="1.5rem"
        >
          <FormControl>
            <FormLabel fontSize="sm" fontWeight={600}>
              Name
            </FormLabel>
            <Input type="text" ref={senderNameRef} placeholder="Your name" />
          </FormControl>
          <FormControl>
            <FormLabel fontSize="sm" fontWeight={600}>
              Email
            </FormLabel>
            <Input
              type="email"
              ref={senderMailRef}
              placeholder="you@example.com"
            />
          </FormControl>
        </Box>
        <FormControl mb="1.5rem">
          <FormLabel fontSize="sm" fontWeight={600}>
            Message
          </FormLabel>
          <Textarea
            ref={messageRef}
            rows={5}
            placeholder="How can we help?"
            bg="white"
          />
        </FormControl>
        <Button
          rightIcon={<HiArrowLongRight size={22} />}
          size="lg"
          onClick={handleClick}
        >
          Send message
        </Button>
      </Box>
    </Box>
  );
}

export default ContactSection;
