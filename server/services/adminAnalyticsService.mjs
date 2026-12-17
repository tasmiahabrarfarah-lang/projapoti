function roundCurrency(num) {
  return Math.round(Number(num || 0) * 100) / 100;
}

function resolveDateRange(range = '30d', customFrom = '', customTo = '') {
  const now = new Date();
  const endIso = customTo ? `${customTo}T23:59:59.999Z` : now.toISOString();

  if (range === 'all') {
    return { startIso: '1970-01-01T00:00:00.000Z', endIso };
  }
  if (range === 'custom' && customFrom) {
    return { startIso: `${customFrom}T00:00:00.000Z`, endIso };
  }

  const start = new Date(now);
  if (range === 'today') {
    start.setUTCHours(0, 0, 0, 0);
  } else if (range === '7d') {
    start.setUTCDate(start.getUTCDate() - 7);
  } else if (range === '90d') {
    start.setUTCDate(start.getUTCDate() - 90);
  } else {
    start.setUTCDate(start.getUTCDate() - 30);
  }
  return { startIso: start.toISOString(), endIso };
}

export async function getAdminAnalytics(db, { range = '30d', dateFrom = '', dateTo = '' } = {}) {
  const { startIso, endIso } = resolveDateRange(range, dateFrom, dateTo);

  const ordersInPeriod = await db.all(
    'SELECT * FROM orders WHERE created_at >= ? AND created_at <= ? ORDER BY created_at ASC',
    startIso,
    endIso
  );

  const allProducts = await db.all(
    'SELECT id, name, sku, category_slug, stock_quantity, low_stock_threshold, availability_status, is_active, is_archived FROM products WHERE COALESCE(is_archived, 0) = 0'
  );

  const allCustomers = await db.all('SELECT id, created_at FROM customers');

  let paidRevenue = 0;
  let paidOrderCount = 0;
  let pendingPaymentValue = 0;
  let cancelledValue = 0;
  let refundedValue = 0;

  let pendingOrders = 0;
  let processingOrders = 0;
  let completedOrders = 0;
  let cancelledOrders = 0;

  const statusCounts = new Map();
  const paymentMethodCounts = new Map();
  const revenueByDateMap = new Map();

  for (const o of ordersInPeriod) {
    statusCounts.set(o.order_status, (statusCounts.get(o.order_status) || 0) + 1);
    const pmEntry = paymentMethodCounts.get(o.payment_method) || {
      count: 0,
      paidRevenue: 0,
      pendingValue: 0,
    };
    pmEntry.count += 1;

    if (o.order_status === 'Pending Confirmation' || o.order_status === 'Confirmed') {
      pendingOrders += 1;
    } else if (
      o.order_status === 'Processing' ||
      o.order_status === 'Shipped' ||
      o.order_status === 'Out for Delivery'
    ) {
      processingOrders += 1;
    } else if (o.order_status === 'Delivered') {
      completedOrders += 1;
    } else if (o.order_status === 'Cancelled') {
      cancelledOrders += 1;
      cancelledValue = roundCurrency(cancelledValue + o.final_total);
    }

    if (o.payment_status === 'Paid' && o.order_status !== 'Cancelled') {
      paidRevenue = roundCurrency(paidRevenue + o.final_total);
      paidOrderCount += 1;
      pmEntry.paidRevenue = roundCurrency(pmEntry.paidRevenue + o.final_total);

      const day = o.created_at.slice(0, 10);
      const dayBucket = revenueByDateMap.get(day) || { date: day, revenue: 0, orders: 0 };
      dayBucket.revenue = roundCurrency(dayBucket.revenue + o.final_total);
      revenueByDateMap.set(day, dayBucket);
    } else if (o.payment_status === 'Pending' && o.order_status !== 'Cancelled') {
      pendingPaymentValue = roundCurrency(pendingPaymentValue + o.final_total);
      pmEntry.pendingValue = roundCurrency(pmEntry.pendingValue + o.final_total);
    } else if (o.payment_status === 'Refunded' || o.payment_status === 'Partially Refunded') {
      refundedValue = roundCurrency(refundedValue + o.final_total);
    }

    const day = o.created_at.slice(0, 10);
    const dayBucket = revenueByDateMap.get(day) || { date: day, revenue: 0, orders: 0 };
    dayBucket.orders += 1;
    revenueByDateMap.set(day, dayBucket);

    paymentMethodCounts.set(o.payment_method, pmEntry);
  }

  const itemRows = await db.all(
    `SELECT oi.product_id, oi.product_name_snapshot, oi.quantity, oi.item_subtotal,
            p.category_slug, o.payment_status
     FROM order_items oi
     JOIN orders o ON o.id = oi.order_id
     LEFT JOIN products p ON p.id = oi.product_id
     WHERE o.created_at >= ? AND o.created_at <= ? AND o.order_status != 'Cancelled'`,
    startIso,
    endIso
  );

  const productSalesMap = new Map();
  const categorySalesMap = new Map();

  for (const r of itemRows) {
    const pBucket = productSalesMap.get(r.product_id) || {
      productId: r.product_id,
      name: r.product_name_snapshot,
      unitsSold: 0,
      grossValue: 0,
      paidRevenue: 0,
    };
    pBucket.unitsSold += r.quantity;
    pBucket.grossValue = roundCurrency(pBucket.grossValue + r.item_subtotal);
    if (r.payment_status === 'Paid') {
      pBucket.paidRevenue = roundCurrency(pBucket.paidRevenue + r.item_subtotal);
    }
    productSalesMap.set(r.product_id, pBucket);

    const catSlug = r.category_slug || 'uncategorized';
    const cBucket = categorySalesMap.get(catSlug) || {
      categorySlug: catSlug,
      unitsSold: 0,
      grossValue: 0,
      paidRevenue: 0,
    };
    cBucket.unitsSold += r.quantity;
    cBucket.grossValue = roundCurrency(cBucket.grossValue + r.item_subtotal);
    if (r.payment_status === 'Paid') {
      cBucket.paidRevenue = roundCurrency(cBucket.paidRevenue + r.item_subtotal);
    }
    categorySalesMap.set(catSlug, cBucket);
  }

  const bestSellingProducts = Array.from(productSalesMap.values())
    .sort((a, b) => b.unitsSold - a.unitsSold)
    .slice(0, 8);

  const leastSellingProducts = allProducts
    .map((p) => {
      const s = productSalesMap.get(p.id);
      return {
        productId: p.id,
        name: p.name,
        unitsSold: s ? s.unitsSold : 0,
        stockQuantity: p.stock_quantity,
      };
    })
    .sort((a, b) => a.unitsSold - b.unitsSold)
    .slice(0, 8);

  const lowStockCount = allProducts.filter(
    (p) => p.stock_quantity > 0 && p.stock_quantity <= (p.low_stock_threshold ?? 5)
  ).length;
  const outOfStockCount = allProducts.filter(
    (p) => p.stock_quantity <= 0 || p.availability_status === 'out_of_stock'
  ).length;

  const newCustomersCount = allCustomers.filter(
    (c) => c.created_at >= startIso && c.created_at <= endIso
  ).length;

  const customerOrderCounts = await db.all(
    "SELECT customer_id, COUNT(*) AS cnt FROM orders WHERE customer_id IS NOT NULL AND order_status != 'Cancelled' GROUP BY customer_id"
  );
  const returningCustomers = customerOrderCounts.filter((c) => c.cnt > 1).length;
  const totalOrderingCustomers = customerOrderCounts.length;
  const totalNonCancelledOrders = customerOrderCounts.reduce((s, c) => s + c.cnt, 0);

  return {
    range,
    startIso,
    endIso,
    overview: {
      totalRevenue: paidRevenue,
      paidOrderCount,
      averageOrderValue: paidOrderCount > 0 ? roundCurrency(paidRevenue / paidOrderCount) : 0,
      pendingPaymentValue,
      cancelledValue,
      refundedValue,
      totalOrders: ordersInPeriod.length,
      pendingOrders,
      processingOrders,
      completedOrders,
      cancelledOrders,
      totalCustomers: allCustomers.length,
      newCustomers: newCustomersCount,
      returningCustomers,
      avgOrdersPerCustomer:
        totalOrderingCustomers > 0
          ? Number((totalNonCancelledOrders / totalOrderingCustomers).toFixed(2))
          : 0,
      totalProducts: allProducts.length,
      lowStockProducts: lowStockCount,
      outOfStockProducts: outOfStockCount,
    },
    charts: {
      revenueOverTime: Array.from(revenueByDateMap.values()).sort((a, b) =>
        a.date.localeCompare(b.date)
      ),
      bestSellingProducts,
      leastSellingProducts,
      salesByCategory: Array.from(categorySalesMap.values()).sort(
        (a, b) => b.grossValue - a.grossValue
      ),
      orderStatusDistribution: Array.from(statusCounts.entries()).map(([status, count]) => ({
        status,
        count,
      })),
      ordersByPaymentMethod: Array.from(paymentMethodCounts.entries()).map(([method, stats]) => ({
        method,
        ...stats,
      })),
    },
  };
}
