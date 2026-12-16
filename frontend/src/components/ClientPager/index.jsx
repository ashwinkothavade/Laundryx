import PropTypes from 'prop-types';
import Pager from '../Pager';

export const PAGE_SIZE = 10;

// Slice an already-loaded list. The page is clamped so that narrowing a
// filter while on page 3 lands on the last real page rather than an empty one.
export const paginate = (items, page, size = PAGE_SIZE) => {
  const totalPages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(Math.max(page, 1), totalPages);
  return {
    rows: items.slice((current - 1) * size, current * size),
    page: current,
    totalPages,
  };
};

// For lists the API returns whole (orders): same controls as the server-paged
// admin lists, so the app pages the same way everywhere.
function ClientPager({ total, page, onChange, noun, size }) {
  const { page: current, totalPages } = paginate(
    new Array(total).fill(0),
    page,
    size
  );
  return (
    <Pager
      page={current}
      limit={size}
      total={total}
      totalPages={totalPages}
      loading={false}
      onChange={onChange}
      noun={noun}
    />
  );
}

ClientPager.propTypes = {
  total: PropTypes.number.isRequired,
  page: PropTypes.number.isRequired,
  onChange: PropTypes.func.isRequired,
  noun: PropTypes.string,
  size: PropTypes.number,
};

ClientPager.defaultProps = { noun: 'orders', size: PAGE_SIZE };

export default ClientPager;
