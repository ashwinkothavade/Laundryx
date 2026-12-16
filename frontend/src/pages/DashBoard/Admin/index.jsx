import {
  Badge,
  Box,
  Button,
  Center,
  Flex,
  HStack,
  Icon,
  IconButton,
  Input,
  InputGroup,
  InputLeftElement,
  SimpleGrid,
  Stat,
  StatHelpText,
  StatLabel,
  StatNumber,
  Table,
  Tag,
  TagCloseButton,
  TagLabel,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  Wrap,
  WrapItem,
  useToast,
} from '@chakra-ui/react';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import PropTypes from 'prop-types';
import { Helmet } from 'react-helmet-async';
import { MdDelete, MdSearch, MdRefresh } from 'react-icons/md';
import Loader from '../../../components/Loader';
import PageTitle from '../../../components/PageTitle';
import Navbar from '../../../components/Navbar';
import AdminFeedback from '../../../components/AdminFeedback';
import Pager from '../../../components/Pager';
import HBar, {
  CATEGORY_COLORS,
  ChartCard,
  Legend,
} from '../../../components/Charts';
import {
  addSettingValue,
  adminCreateCoupon,
  adminDeleteCoupon,
  adminDeleteUser,
  adminGetAnalytics,
  adminGetCatalog,
  adminGetOrders,
  adminGetUsers,
  adminListCoupons,
  adminSetApproval,
  adminUpdateUserRole,
  getSettings,
  removeSettingValue,
  upsertSetting,
} from '../../../utils/apis';
import { getApiErrorMessage } from '../../../utils/errors';
import { useAsyncAction } from '../../../hooks/useAsyncAction';
import Dropdown from '../../../components/Dropdown';

// Lists the launderers maintain; the admin may look but not touch.
const LAUNDERER_OWNED = ['locations', 'timeSlots'];

const ROLE_COLORS = { admin: 'purple', launderer: 'pink', customer: 'blue' };

const money = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`;

function ScrollTable({ children }) {
  return (
    <Box overflowX="auto" w="100%">
      <Table variant="simple" size="sm" minW="40rem">
        {children}
      </Table>
    </Box>
  );
}

ScrollTable.propTypes = {
  children: PropTypes.node.isRequired,
};

function AdminDashboard() {
  const toast = useToast();
  const { run, isPending, busy } = useAsyncAction();
  const notify = (title, status, description = '') =>
    toast({
      position: 'top',
      title,
      description,
      status,
      duration: 2500,
      isClosable: true,
    });

  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState(null);
  const [users, setUsers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [settings, setSettings] = useState({});
  const [newValue, setNewValue] = useState({});
  const [newKey, setNewKey] = useState('');
  const [coupons, setCoupons] = useState([]);
  const emptyCoupon = {
    code: '',
    discountType: 'percent',
    value: '',
    minOrder: '',
  };
  const [newCoupon, setNewCoupon] = useState(emptyCoupon);
  const [refreshing, setRefreshing] = useState(false);

  // Search / filter state for the data tables.
  const [userSearch, setUserSearch] = useState('');
  const [userRole, setUserRole] = useState('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatus, setOrderStatus] = useState('all');
  const [orderPaid, setOrderPaid] = useState('all');
  const [catalogSearch, setCatalogSearch] = useState('');

  // Each table is a window onto a collection now, so it carries its own page
  // and the server's count of what is behind it.
  const BLANK_PAGE = { page: 1, limit: 25, total: 0, totalPages: 1 };
  const [usersPage, setUsersPage] = useState(1);
  const [ordersPage, setOrdersPage] = useState(1);
  const [catalogPage, setCatalogPage] = useState(1);
  const [usersMeta, setUsersMeta] = useState(BLANK_PAGE);
  const [ordersMeta, setOrdersMeta] = useState(BLANK_PAGE);
  const [catalogMeta, setCatalogMeta] = useState(BLANK_PAGE);
  const [listLoading, setListLoading] = useState(false);

  const orderStatusOf = (o) => {
    if (o.deliveredStatus) return 'delivered';
    if (o.pickUpStatus) return 'pickedup';
    if (o.acceptedStatus) return 'accepted';
    return 'pending';
  };

  // Searching and filtering happen on the server with pagination: filtering a
  // single page in the browser would only ever search the rows already on
  // screen, which looks like "no results" for anything further down.
  // "Empty" and "nothing matched" need telling apart, and the rows on screen
  // can't do it: a filter that matches nothing leaves them empty too.
  const usersFiltered = userSearch.trim() !== '' || userRole !== 'all';
  const ordersFiltered =
    orderSearch.trim() !== '' || orderStatus !== 'all' || orderPaid !== 'all';
  const catalogFiltered = catalogSearch.trim() !== '';

  // These used to be computed from the full user and order lists. With the
  // lists paginated those arrays are one page, so deriving from them would
  // describe page one and call it the system. The server counts them instead.
  const derived = useMemo(
    () => ({
      pendingApprovals: analytics?.pendingApprovals ?? 0,
      outstanding: analytics?.outstanding ?? 0,
      avgOrderValue: analytics?.avgOrderValue ?? 0,
      statusCounts: analytics?.statusCounts ?? {
        pending: 0,
        accepted: 0,
        pickedup: 0,
        delivered: 0,
      },
    }),
    [analytics]
  );

  // The query each table is currently showing. Blank values are dropped so the
  // request carries only what is actually being filtered on.
  const listParams = useCallback(() => {
    const clean = (o) =>
      Object.fromEntries(Object.entries(o).filter(([, v]) => v !== ''));
    return {
      users: clean({
        page: usersPage,
        q: userSearch.trim(),
        role: userRole === 'all' ? '' : userRole,
      }),
      orders: clean({
        page: ordersPage,
        q: orderSearch.trim(),
        status: orderStatus === 'all' ? '' : orderStatus,
        paid: orderPaid === 'all' ? '' : orderPaid,
      }),
      catalog: clean({ page: catalogPage, q: catalogSearch.trim() }),
    };
  }, [
    usersPage,
    userSearch,
    userRole,
    ordersPage,
    orderSearch,
    orderStatus,
    orderPaid,
    catalogPage,
    catalogSearch,
  ]);

  const applyList = (result, setRows, setMeta, key) => {
    if (result.status !== 'fulfilled') return;
    const { data } = result.value;
    setRows(data[key]);
    setMeta({
      page: data.page,
      limit: data.limit,
      total: data.total,
      totalPages: data.totalPages,
    });
  };

  // Bumped by every list request. A slow response for an older filter/page
  // must not overwrite the newer one that already landed.
  const listRequestId = useRef(0);

  // Just the three tables, for when a filter or a page changes. Returns true
  // when every table loaded.
  const loadLists = useCallback(async () => {
    listRequestId.current += 1;
    const id = listRequestId.current;
    setListLoading(true);
    const p = listParams();
    const results = await Promise.allSettled([
      adminGetUsers(p.users),
      adminGetOrders(p.orders),
      adminGetCatalog(p.catalog),
    ]);
    if (id !== listRequestId.current) return false;
    const [u, o, c] = results;
    applyList(u, setUsers, setUsersMeta, 'users');
    applyList(o, setOrders, setOrdersMeta, 'orders');
    applyList(c, setCatalog, setCatalogMeta, 'items');
    setListLoading(false);
    const failed = results.find((r) => r.status === 'rejected');
    if (failed) {
      notify(
        'Could not load some data',
        'error',
        getApiErrorMessage(failed.reason)
      );
    }
    return !failed;
  }, [listParams]);

  // Returns true when nothing failed, so refresh() can report honestly.
  const loadAll = async () => {
    listRequestId.current += 1;
    const id = listRequestId.current;
    const p = listParams();
    const results = await Promise.allSettled([
      adminGetAnalytics(),
      adminGetUsers(p.users),
      adminGetOrders(p.orders),
      adminGetCatalog(p.catalog),
      getSettings(),
      adminListCoupons(),
    ]);
    const [a, u, o, c, s, cp] = results;
    if (a.status === 'fulfilled') setAnalytics(a.value.data.analytics);
    if (id === listRequestId.current) {
      applyList(u, setUsers, setUsersMeta, 'users');
      applyList(o, setOrders, setOrdersMeta, 'orders');
      applyList(c, setCatalog, setCatalogMeta, 'items');
    }
    if (s.status === 'fulfilled') setSettings(s.value.data.settings);
    if (cp.status === 'fulfilled') setCoupons(cp.value.data.coupons);
    setLoading(false);
    const failed = results.find((r) => r.status === 'rejected');
    if (failed) {
      notify(
        'Could not load some data',
        'error',
        getApiErrorMessage(failed.reason)
      );
    }
    return !failed;
  };

  // After a user mutation the totals, pager and analytics are stale, and a
  // row may no longer match the active filter. Re-query rather than patching
  // local state; if the page just emptied, go back one page (the page effect
  // then reloads).
  const reloadAfterUserChange = async (pageEmptied = false) => {
    adminGetAnalytics()
      .then((res) => setAnalytics(res.data.analytics))
      .catch(() => {
        // Stale analytics are corrected by the next refresh.
      });
    if (pageEmptied && usersPage > 1) {
      setUsersPage(usersPage - 1);
      return;
    }
    await loadLists();
  };

  // Re-query when a filter or page changes. Debounced, so typing in a search
  // box does not fire a request per keystroke; the first render is skipped
  // because loadAll has already fetched with these same parameters.
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return undefined;
    }
    const t = setTimeout(loadLists, 300);
    return () => clearTimeout(t);
  }, [loadLists]);

  // A filter change makes the current page number meaningless — page 4 of the
  // old result set is rarely page 4 of the new one — so go back to the first.
  useEffect(() => {
    setUsersPage(1);
  }, [userSearch, userRole]);
  useEffect(() => {
    setOrdersPage(1);
  }, [orderSearch, orderStatus, orderPaid]);
  useEffect(() => {
    setCatalogPage(1);
  }, [catalogSearch]);

  const refresh = async () => {
    setRefreshing(true);
    const ok = await loadAll();
    setRefreshing(false);
    if (ok) notify('Dashboard refreshed', 'success');
  };

  const createCoupon = async () => {
    try {
      const res = await adminCreateCoupon({
        code: newCoupon.code.trim(),
        discountType: newCoupon.discountType,
        value: Number(newCoupon.value),
        minOrder: Number(newCoupon.minOrder) || 0,
      });
      setCoupons((prev) => [res.data.coupon, ...prev]);
      setNewCoupon(emptyCoupon);
      notify('Coupon created', 'success');
    } catch (err) {
      notify(
        'Could not create coupon',
        'error',
        err.response?.data?.message || ''
      );
    }
  };

  const removeCoupon = async (id) => {
    try {
      await adminDeleteCoupon(id);
      setCoupons((prev) => prev.filter((c) => c._id !== id));
      notify('Coupon deleted', 'success');
    } catch (err) {
      notify('Could not delete coupon', 'error');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const changeRole = async (id, role) => {
    try {
      const res = await adminUpdateUserRole(id, role);
      setUsers((prev) => prev.map((u) => (u._id === id ? res.data.user : u)));
      notify('Role updated', 'success');
      await reloadAfterUserChange();
    } catch (err) {
      notify(
        'Could not update role',
        'error',
        err.response?.data?.message || ''
      );
    }
  };

  const removeUser = async (id) => {
    try {
      await adminDeleteUser(id);
      setUsers((prev) => prev.filter((u) => u._id !== id));
      notify('User deleted', 'success');
      await reloadAfterUserChange(users.length === 1);
    } catch (err) {
      notify(
        'Could not delete user',
        'error',
        err.response?.data?.message || ''
      );
    }
  };

  const toggleApproval = async (id, approved) => {
    try {
      const res = await adminSetApproval(id, approved);
      setUsers((prev) => prev.map((u) => (u._id === id ? res.data.user : u)));
      notify(approved ? 'Launderer approved' : 'Approval revoked', 'success');
      await reloadAfterUserChange();
    } catch (err) {
      notify(
        'Could not update approval',
        'error',
        err.response?.data?.message || ''
      );
    }
  };

  const addValue = async (key) => {
    const value = (newValue[key] || '').trim();
    if (!value) return;
    try {
      const res = await addSettingValue(key, value);
      setSettings((prev) => ({ ...prev, [key]: res.data.values }));
      setNewValue((prev) => ({ ...prev, [key]: '' }));
    } catch (err) {
      notify('Could not add value', 'error');
    }
  };

  const removeValue = async (key, value) => {
    try {
      const res = await removeSettingValue(key, value);
      setSettings((prev) => ({ ...prev, [key]: res.data.values }));
    } catch (err) {
      notify('Could not remove value', 'error');
    }
  };

  const createList = async () => {
    const key = newKey.trim();
    if (!key) return;
    try {
      await upsertSetting(key, []);
      setSettings((prev) => ({ ...prev, [key]: [] }));
      setNewKey('');
      notify(`List "${key}" created`, 'success');
    } catch (err) {
      notify('Could not create list', 'error');
    }
  };

  if (loading) {
    return (
      <>
        <Navbar />
        <Center h="100vh">
          <Loader />
        </Center>
      </>
    );
  }

  return (
    <>
      <Helmet>
        <title>LaundriX - Admin</title>
      </Helmet>
      <Navbar />
      <Box
        pt={{ base: '70px', md: '90px' }}
        px={{ base: '1rem', md: '3rem' }}
        pb="3rem"
        maxW="80rem"
        mx="auto"
      >
        <Flex
          justify="space-between"
          align={{ base: 'start', sm: 'center' }}
          direction={{ base: 'column', sm: 'row' }}
          gap={3}
          mb="1.5rem"
        >
          <Box>
            <PageTitle>Admin console</PageTitle>
            <Text color="gray.500" fontSize="sm">
              Marketplace overview and management
            </Text>
          </Box>
          <Button
            leftIcon={<MdRefresh size={18} />}
            variant="outline"
            colorScheme="purple"
            size="sm"
            isLoading={refreshing}
            loadingText="Refreshing"
            onClick={refresh}
          >
            Refresh
          </Button>
        </Flex>
        <Tabs colorScheme="purple" variant="enclosed" isLazy>
          <TabList overflowX="auto" overflowY="hidden">
            <Tab>Analytics</Tab>
            <Tab>Users</Tab>
            <Tab>Orders</Tab>
            <Tab>Catalog</Tab>
            <Tab>Coupons</Tab>
            <Tab>Feedback</Tab>
            <Tab>Settings</Tab>
          </TabList>
          <TabPanels>
            {/* Analytics */}
            <TabPanel px={0}>
              {analytics && (
                <>
                  <SimpleGrid
                    columns={{ base: 1, sm: 2, lg: 3 }}
                    spacing={4}
                    mb="1.5rem"
                  >
                    <StatCard
                      label="Total Users"
                      value={analytics.totalUsers}
                      help={`${analytics.usersByRole?.customer || 0} customers, ${
                        analytics.usersByRole?.launderer || 0
                      } launderers`}
                    />
                    <StatCard
                      label="Total Orders"
                      value={analytics.totalOrders}
                      help={`${derived.statusCounts.delivered} delivered`}
                    />
                    <StatCard
                      label="Paid Revenue"
                      value={money(analytics.paidRevenue)}
                      help={`Avg ${money(derived.avgOrderValue)} / paid order`}
                    />
                    <StatCard
                      label="Outstanding"
                      value={money(derived.outstanding)}
                      help="Unpaid order value"
                    />
                    <StatCard
                      label="Catalog Items"
                      value={analytics.totalCatalogItems}
                      help="Across all launderers"
                    />
                    <StatCard
                      label="Pending Approvals"
                      value={derived.pendingApprovals}
                      help="Launderers awaiting review"
                    />
                  </SimpleGrid>

                  <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={5}>
                    <ChartCard
                      title="Orders per launderer"
                      subtitle="Order volume by provider"
                    >
                      <HBar
                        data={(analytics.ordersPerLaunderer || []).map((o) => ({
                          label: o.launderer,
                          value: o.orders,
                        }))}
                        defaultColor="#584BAC"
                      />
                    </ChartCard>

                    <ChartCard
                      title="Users by role"
                      subtitle="Marketplace composition"
                    >
                      <HBar
                        labelWidth="6.5rem"
                        data={['customer', 'launderer', 'admin'].map((r) => ({
                          label: `${r[0].toUpperCase()}${r.slice(1)}s`,
                          value: analytics.usersByRole?.[r] || 0,
                          color: CATEGORY_COLORS[r],
                        }))}
                      />
                      <Legend
                        items={[
                          {
                            label: 'Customers',
                            color: CATEGORY_COLORS.customer,
                          },
                          {
                            label: 'Launderers',
                            color: CATEGORY_COLORS.launderer,
                          },
                          { label: 'Admins', color: CATEGORY_COLORS.admin },
                        ]}
                      />
                    </ChartCard>

                    <ChartCard
                      title="Orders by status"
                      subtitle="Where orders are in the pipeline"
                    >
                      <HBar
                        labelWidth="6.5rem"
                        data={[
                          {
                            label: 'Pending',
                            value: derived.statusCounts.pending,
                            color: '#B5B5C2',
                          },
                          {
                            label: 'Accepted',
                            value: derived.statusCounts.accepted,
                            color: '#A0A0AE',
                          },
                          {
                            label: 'Picked up',
                            value: derived.statusCounts.pickedup,
                            color: '#584BAC',
                          },
                          {
                            label: 'Delivered',
                            value: derived.statusCounts.delivered,
                            color: '#584BAC',
                          },
                        ]}
                      />
                    </ChartCard>

                    <ChartCard
                      title="Revenue"
                      subtitle="Collected vs outstanding"
                    >
                      <HBar
                        labelWidth="6.5rem"
                        format={money}
                        data={[
                          {
                            label: 'Collected',
                            value: analytics.paidRevenue || 0,
                            color: '#584BAC',
                          },
                          {
                            label: 'Outstanding',
                            value: derived.outstanding,
                            color: '#A0A0AE',
                          },
                        ]}
                      />
                    </ChartCard>
                  </SimpleGrid>
                </>
              )}
            </TabPanel>

            {/* Users */}
            <TabPanel px={0}>
              <Flex
                direction={{ base: 'column', md: 'row' }}
                gap={3}
                mb="1rem"
                align={{ md: 'center' }}
              >
                <SearchInput
                  value={userSearch}
                  onChange={setUserSearch}
                  placeholder="Search username or email"
                />
                <Dropdown
                  size="sm"
                  w={{ base: '100%', md: '10rem' }}
                  value={userRole}
                  onChange={setUserRole}
                  options={[
                    { value: 'all', label: 'All roles' },
                    { value: 'customer', label: 'Customers' },
                    { value: 'launderer', label: 'Launderers' },
                    { value: 'admin', label: 'Admins' },
                  ]}
                />
                <Pager
                  page={usersMeta.page}
                  limit={usersMeta.limit}
                  total={usersMeta.total}
                  totalPages={usersMeta.totalPages}
                  loading={listLoading}
                  noun="users"
                  onChange={setUsersPage}
                />
              </Flex>
              <ScrollTable>
                <Thead>
                  <Tr>
                    <Th>Username</Th>
                    <Th>Email</Th>
                    <Th>Role</Th>
                    <Th>Approval</Th>
                    <Th>Change role</Th>
                    <Th>Delete</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {users.map((u) => (
                    <Tr key={u._id}>
                      <Td>{u.username}</Td>
                      <Td>{u.email}</Td>
                      <Td>
                        <Badge colorScheme={ROLE_COLORS[u.role] || 'gray'}>
                          {u.role}
                        </Badge>
                      </Td>
                      <Td>
                        {u.role === 'launderer' ? (
                          <HStack>
                            <Tag
                              size="sm"
                              colorScheme={u.approved ? 'green' : 'orange'}
                            >
                              {u.approved ? 'Approved' : 'Pending'}
                            </Tag>
                            <Button
                              size="xs"
                              variant="outline"
                              colorScheme={u.approved ? 'red' : 'green'}
                              isLoading={isPending(`approval-${u._id}`)}
                              isDisabled={busy}
                              onClick={() =>
                                run(`approval-${u._id}`, () =>
                                  toggleApproval(u._id, !u.approved)
                                )
                              }
                            >
                              {u.approved ? 'Revoke' : 'Approve'}
                            </Button>
                          </HStack>
                        ) : (
                          <Text color="gray.400">None</Text>
                        )}
                      </Td>
                      <Td>
                        <Dropdown
                          size="sm"
                          w="9rem"
                          value={u.role}
                          isDisabled={busy}
                          onChange={(next) =>
                            run(`role-${u._id}`, () => changeRole(u._id, next))
                          }
                          options={[
                            { value: 'customer', label: 'customer' },
                            { value: 'launderer', label: 'launderer' },
                            { value: 'admin', label: 'admin' },
                          ]}
                        />
                      </Td>
                      <Td>
                        <IconButton
                          aria-label="Delete user"
                          size="sm"
                          colorScheme="red"
                          variant="ghost"
                          icon={<MdDelete size={18} />}
                          isLoading={isPending(`remove-user-${u._id}`)}
                          isDisabled={busy}
                          onClick={() =>
                            run(`remove-user-${u._id}`, () => removeUser(u._id))
                          }
                        />
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </ScrollTable>
              {users.length === 0 && (
                <Text color="gray.500" mt="1rem">
                  {usersFiltered
                    ? 'No users match your filters.'
                    : 'No users yet.'}
                </Text>
              )}
            </TabPanel>

            {/* Orders */}
            <TabPanel px={0}>
              <Flex
                direction={{ base: 'column', md: 'row' }}
                gap={3}
                mb="1rem"
                align={{ md: 'center' }}
              >
                <SearchInput
                  value={orderSearch}
                  onChange={setOrderSearch}
                  placeholder="Search customer or launderer"
                />
                <Dropdown
                  size="sm"
                  w={{ base: '100%', md: '10rem' }}
                  value={orderStatus}
                  onChange={setOrderStatus}
                  options={[
                    { value: 'all', label: 'All statuses' },
                    { value: 'pending', label: 'Pending' },
                    { value: 'accepted', label: 'Accepted' },
                    { value: 'pickedup', label: 'Picked up' },
                    { value: 'delivered', label: 'Delivered' },
                  ]}
                />
                <Dropdown
                  size="sm"
                  w={{ base: '100%', md: '8rem' }}
                  value={orderPaid}
                  onChange={setOrderPaid}
                  options={[
                    { value: 'all', label: 'All' },
                    { value: 'paid', label: 'Paid' },
                    { value: 'unpaid', label: 'Unpaid' },
                  ]}
                />
                <Pager
                  page={ordersMeta.page}
                  limit={ordersMeta.limit}
                  total={ordersMeta.total}
                  totalPages={ordersMeta.totalPages}
                  loading={listLoading}
                  noun="orders"
                  onChange={setOrdersPage}
                />
              </Flex>
              <ScrollTable>
                <Thead>
                  <Tr>
                    <Th>Customer</Th>
                    <Th>Launderer</Th>
                    <Th isNumeric>Total</Th>
                    <Th>Status</Th>
                    <Th>Paid</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {orders.map((o) => (
                    <Tr key={o._id}>
                      <Td>{o.user?.username || '—'}</Td>
                      <Td>{o.launderer?.username}</Td>
                      <Td isNumeric>{money(o.orderTotal)}</Td>
                      <Td>
                        {(() => {
                          const s = orderStatusOf(o);
                          const map = {
                            delivered: { c: 'green', t: 'Delivered' },
                            pickedup: { c: 'blue', t: 'Picked up' },
                            accepted: { c: 'orange', t: 'Accepted' },
                            pending: { c: 'gray', t: 'Pending' },
                          };
                          return (
                            <Tag size="sm" colorScheme={map[s].c}>
                              {map[s].t}
                            </Tag>
                          );
                        })()}
                      </Td>
                      <Td>
                        <Tag size="sm" colorScheme={o.paid ? 'green' : 'red'}>
                          {o.paid ? 'Paid' : 'Unpaid'}
                        </Tag>
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </ScrollTable>
              {orders.length === 0 && (
                <Text color="gray.500" mt="1rem">
                  {ordersFiltered
                    ? 'No orders match your filters.'
                    : 'No orders yet.'}
                </Text>
              )}
            </TabPanel>

            {/* Catalog */}
            <TabPanel px={0}>
              <Flex
                direction={{ base: 'column', md: 'row' }}
                gap={3}
                mb="1rem"
                align={{ md: 'center' }}
              >
                <SearchInput
                  value={catalogSearch}
                  onChange={setCatalogSearch}
                  placeholder="Search launderer, clothing or wash"
                />
                <Pager
                  page={catalogMeta.page}
                  limit={catalogMeta.limit}
                  total={catalogMeta.total}
                  totalPages={catalogMeta.totalPages}
                  loading={listLoading}
                  noun="items"
                  onChange={setCatalogPage}
                />
              </Flex>
              <ScrollTable>
                <Thead>
                  <Tr>
                    <Th>Launderer</Th>
                    <Th>Clothing</Th>
                    <Th>Wash type</Th>
                    <Th isNumeric>Price</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {catalog.map((c) => (
                    <Tr key={c._id}>
                      <Td>{c.launderer?.username || '—'}</Td>
                      <Td>{c.clothingType}</Td>
                      <Td>{c.washType}</Td>
                      <Td isNumeric>{money(c.price)}</Td>
                    </Tr>
                  ))}
                </Tbody>
              </ScrollTable>
              {catalog.length === 0 && (
                <Text color="gray.500" mt="1rem">
                  {catalogFiltered
                    ? 'No items match your search.'
                    : 'No catalog items yet.'}
                </Text>
              )}
            </TabPanel>

            {/* Coupons */}
            <TabPanel px={0}>
              <Box
                border="1px solid #E2E2E2"
                borderRadius="0.6rem"
                p="1rem"
                mb="1.5rem"
              >
                <Text fontWeight={600} mb="1rem">
                  Create a coupon
                </Text>
                <Flex
                  direction={{ base: 'column', md: 'row' }}
                  gap={3}
                  align={{ md: 'end' }}
                  wrap="wrap"
                >
                  <Input
                    placeholder="CODE"
                    w={{ base: '100%', md: '8rem' }}
                    value={newCoupon.code}
                    onChange={(e) =>
                      setNewCoupon({ ...newCoupon, code: e.target.value })
                    }
                  />
                  <Dropdown
                    w={{ base: '100%', md: '9rem' }}
                    value={newCoupon.discountType}
                    onChange={(next) =>
                      setNewCoupon({ ...newCoupon, discountType: next })
                    }
                    options={[
                      { value: 'percent', label: 'Percent' },
                      { value: 'flat', label: 'Flat' },
                    ]}
                  />
                  <Input
                    type="number"
                    placeholder="Value"
                    w={{ base: '100%', md: '7rem' }}
                    value={newCoupon.value}
                    onChange={(e) =>
                      setNewCoupon({ ...newCoupon, value: e.target.value })
                    }
                  />
                  <Input
                    type="number"
                    placeholder="Min order"
                    w={{ base: '100%', md: '8rem' }}
                    value={newCoupon.minOrder}
                    onChange={(e) =>
                      setNewCoupon({ ...newCoupon, minOrder: e.target.value })
                    }
                  />
                  <Button
                    bg="#584BAC"
                    color="white"
                    _hover={{ bg: '#473A93' }}
                    isLoading={isPending('create-coupon')}
                    isDisabled={busy}
                    onClick={() => run('create-coupon', createCoupon)}
                  >
                    Create
                  </Button>
                </Flex>
              </Box>
              <ScrollTable>
                <Thead>
                  <Tr>
                    <Th>Code</Th>
                    <Th>Type</Th>
                    <Th isNumeric>Value</Th>
                    <Th isNumeric>Min order</Th>
                    <Th>Status</Th>
                    <Th>Delete</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {coupons.map((c) => (
                    <Tr key={c._id}>
                      <Td fontWeight={600}>{c.code}</Td>
                      <Td>{c.discountType}</Td>
                      <Td isNumeric>
                        {c.discountType === 'percent'
                          ? `${c.value}%`
                          : `₹${c.value}`}
                      </Td>
                      <Td isNumeric>₹{c.minOrder}</Td>
                      <Td>
                        <Tag
                          size="sm"
                          colorScheme={c.active ? 'green' : 'gray'}
                        >
                          {c.active ? 'Active' : 'Inactive'}
                        </Tag>
                      </Td>
                      <Td>
                        <IconButton
                          aria-label="Delete coupon"
                          size="sm"
                          colorScheme="red"
                          variant="ghost"
                          icon={<MdDelete size={18} />}
                          isLoading={isPending(`remove-coupon-${c._id}`)}
                          isDisabled={busy}
                          onClick={() =>
                            run(`remove-coupon-${c._id}`, () =>
                              removeCoupon(c._id)
                            )
                          }
                        />
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </ScrollTable>
              {coupons.length === 0 && (
                <Text color="gray.500">No coupons yet.</Text>
              )}
            </TabPanel>

            {/* Feedback */}
            <TabPanel px={0}>
              <AdminFeedback />
            </TabPanel>

            {/* Settings */}
            <TabPanel px={0}>
              <Text color="gray.600" mb="1rem">
                These lists drive the app dynamically. Venues and time slots are
                set by the launderers, so they are view-only here.
              </Text>
              {Object.entries(settings).map(([key, values]) => (
                <Box
                  key={key}
                  border="1px solid #E2E2E2"
                  borderRadius="0.6rem"
                  p="1rem"
                  mb="1rem"
                >
                  <Text fontWeight={600} mb="0.5rem" textTransform="capitalize">
                    {key}
                  </Text>
                  <Wrap mb="0.75rem">
                    {values.map((v) => (
                      <WrapItem key={v}>
                        <Tag colorScheme="purple" borderRadius="full">
                          <TagLabel>{v}</TagLabel>
                          {!LAUNDERER_OWNED.includes(key) && (
                            <TagCloseButton
                              isDisabled={busy}
                              onClick={() =>
                                run(`remove-${key}-${v}`, () =>
                                  removeValue(key, v)
                                )
                              }
                            />
                          )}
                        </Tag>
                      </WrapItem>
                    ))}
                    {values.length === 0 && (
                      <Text color="gray.400" fontSize="sm">
                        No values yet.
                      </Text>
                    )}
                  </Wrap>
                  {LAUNDERER_OWNED.includes(key) ? (
                    <Text fontSize="xs" color="gray.500">
                      View only, managed by launderers.
                    </Text>
                  ) : (
                    <HStack maxW="24rem">
                      <Input
                        size="sm"
                        placeholder={`Add to ${key}`}
                        value={newValue[key] || ''}
                        onChange={(e) =>
                          setNewValue((prev) => ({
                            ...prev,
                            [key]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) =>
                          e.key === 'Enter' &&
                          run(`add-${key}`, () => addValue(key))
                        }
                      />
                      <Button
                        size="sm"
                        colorScheme="purple"
                        isLoading={isPending(`add-${key}`)}
                        isDisabled={busy}
                        onClick={() => run(`add-${key}`, () => addValue(key))}
                      >
                        Add
                      </Button>
                    </HStack>
                  )}
                </Box>
              ))}
              <Flex gap={2} maxW="24rem" mt="1rem">
                <Input
                  size="sm"
                  placeholder="New list name (e.g. hostels)"
                  value={newKey}
                  onChange={(e) => setNewKey(e.target.value)}
                  onKeyDown={(e) =>
                    e.key === 'Enter' && run('create-list', createList)
                  }
                />
                <Button
                  size="sm"
                  bg="#584BAC"
                  color="white"
                  _hover={{ bg: '#473A93' }}
                  isLoading={isPending('create-list')}
                  isDisabled={busy}
                  onClick={() => run('create-list', createList)}
                >
                  Create list
                </Button>
              </Flex>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Box>
    </>
  );
}

function StatCard({ label, value, help }) {
  return (
    <Stat
      borderTop="2px solid"
      borderColor="lx.brand"
      pt="0.9rem"
      pb="0.5rem"
      px={0}
      bg="transparent"
    >
      <StatLabel color="lx.muted" fontWeight={500}>
        {label}
      </StatLabel>
      <StatNumber fontWeight={400} fontSize="2.4rem" lineHeight="1.15">
        {value}
      </StatNumber>
      {help && (
        <StatHelpText color="lx.muted" mb={0} mt="0.15rem">
          {help}
        </StatHelpText>
      )}
    </Stat>
  );
}

StatCard.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  help: PropTypes.string,
};

StatCard.defaultProps = {
  help: '',
};

function SearchInput({ value, onChange, placeholder }) {
  return (
    <InputGroup size="sm" maxW={{ base: '100%', md: '18rem' }}>
      <InputLeftElement pointerEvents="none">
        <Icon as={MdSearch} color="gray.400" />
      </InputLeftElement>
      <Input
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        borderRadius="0.6rem"
        bg="white"
      />
    </InputGroup>
  );
}

SearchInput.propTypes = {
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  placeholder: PropTypes.string,
};

SearchInput.defaultProps = { placeholder: 'Search…' };

export default AdminDashboard;
