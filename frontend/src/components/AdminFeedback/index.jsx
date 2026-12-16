import { Box, Center, Flex, Stack, Tag, Text } from '@chakra-ui/react';
import React, { useEffect, useState } from 'react';
import Loader from '../Loader';
import { adminGetFeedback } from '../../utils/apis';
import EmptyState from '../EmptyState';
import Pager from '../Pager';

const LIMIT = 10;

// Everything students have said about launderers. Read-only: the admin is the
// audience for this, not an editor of it.
function AdminFeedback() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ feedback: [], total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  // Bumped by Retry to re-run the loader for the same page.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setLoading(true);
    adminGetFeedback({ page, limit: LIMIT })
      .then((res) => {
        if (live) {
          setData(res.data);
          setFailed(false);
        }
      })
      .catch(() => live && setFailed(true))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [page, attempt]);

  if (loading && data.feedback.length === 0) {
    return (
      <Center py="3rem">
        <Loader />
      </Center>
    );
  }
  if (failed) {
    return (
      <EmptyState
        title="Could not load feedback"
        description="Check your connection and try again."
        action="Retry"
        onAction={() => setAttempt((n) => n + 1)}
      />
    );
  }

  return (
    <Stack gap={4}>
      <Pager
        page={page}
        limit={LIMIT}
        total={data.total}
        totalPages={data.pages}
        loading={loading}
        noun="feedback"
        onChange={setPage}
      />
      {data.feedback.length === 0 && (
        <Text color="gray.500">No feedback yet.</Text>
      )}
      {data.feedback.map((f) => (
        <Box
          key={f._id}
          border="1px solid"
          borderColor="lx.line"
          borderRadius="0.6rem"
          p="0.9rem 1.1rem"
          bg="white"
        >
          <Flex justify="space-between" gap={3} wrap="wrap" mb="0.25rem">
            <Flex gap={2} align="center" wrap="wrap">
              <Text fontWeight={600}>
                {f.student?.username || 'Deleted user'}
              </Text>
              <Text color="gray.400">about</Text>
              <Tag variant="subtle">
                {f.launderer?.username || 'Deleted launderer'}
              </Tag>
            </Flex>
            <Text fontSize="sm" color="gray.500">
              <Text as="span" color="lx.amber">
                {'★'.repeat(f.rating)}
              </Text>
              {'☆'.repeat(5 - f.rating)},{' '}
              {new Date(f.createdAt).toLocaleString()}
            </Text>
          </Flex>
          <Text fontSize="sm" color="gray.700">
            {f.message}
          </Text>
        </Box>
      ))}
    </Stack>
  );
}

export default AdminFeedback;
