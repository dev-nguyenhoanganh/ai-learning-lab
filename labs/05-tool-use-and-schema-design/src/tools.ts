// Schema và implementation giả của các tool. Không gọi API ngoài: dữ liệu nằm trong bộ nhớ.
//
// Description viết bằng tiếng Anh, giống phần lớn hệ thống thật. Đây là văn bản Claude đọc
// để chọn tool, nên nó là một phần của prompt chứ không phải comment cho người đọc code.
import type Anthropic from "@anthropic-ai/sdk";
import type { ToolImpl } from "./loop.ts";

// ---------------------------------------------------------------------------
// Dữ liệu giả
// ---------------------------------------------------------------------------

const ORDERS: Record<string, { status: string; items: string[]; tracking_number: string | null }> = {
  A1001: { status: "shipped", items: ["Bàn phím cơ"], tracking_number: "VN123456" },
  A1002: { status: "processing", items: ["Chuột không dây", "Lót chuột"], tracking_number: null },
};

const ETAS: Record<string, string> = { VN123456: "2026-12-05" };

/** Đọc một tham số string từ input của tool_use. Input do model sinh ra, nên phải kiểm tra như input của người dùng. */
function requireString(input: unknown, key: string): string {
  const value = (input as Record<string, unknown> | null)?.[key];
  if (typeof value !== "string" || value === "") {
    throw new Error(`Missing required parameter "${key}" (non-empty string).`);
  }
  return value;
}

// ---------------------------------------------------------------------------
// E1: hai tool có phụ thuộc. get_shipping_eta cần tracking_number lấy từ get_order_status.
// ---------------------------------------------------------------------------

export const ORDER_TOOLS: Anthropic.Tool[] = [
  {
    name: "get_order_status",
    description:
      "Look up the current status of ONE customer order by its order ID (format: 'A' followed by 4 digits, e.g. A1001). " +
      "Returns JSON with status, items and tracking_number (null until the order ships). " +
      "Call it once per order; for several orders, call it several times. " +
      "Do not guess an order ID the user has not given.",
    input_schema: {
      type: "object",
      properties: {
        order_id: { type: "string", description: "Order ID, e.g. A1001" },
      },
      required: ["order_id"],
    },
  },
  {
    name: "get_shipping_eta",
    description:
      "Get the estimated delivery date of a shipped parcel by its carrier tracking number (e.g. VN123456). " +
      "Only works for orders whose status is 'shipped'. Get the tracking number from get_order_status first. " +
      "Do not pass an order ID here.",
    input_schema: {
      type: "object",
      properties: {
        tracking_number: { type: "string", description: "Carrier tracking number, e.g. VN123456" },
      },
      required: ["tracking_number"],
    },
  },
];

export const ORDER_TOOL_HANDLERS: Record<string, ToolImpl> = {
  get_order_status(input) {
    const orderId = requireString(input, "order_id");
    const order = ORDERS[orderId];
    // Ném lỗi thay vì trả chuỗi bình thường: runToolCalls sẽ đổi lỗi thành tool_result có is_error: true.
    if (!order) throw new Error(`Order ${orderId} not found.`);
    return JSON.stringify({ order_id: orderId, ...order });
  },
  get_shipping_eta(input) {
    const tracking = requireString(input, "tracking_number");
    const eta = ETAS[tracking];
    if (!eta) throw new Error(`Tracking number ${tracking} not found.`);
    return JSON.stringify({ tracking_number: tracking, eta });
  },
};

// ---------------------------------------------------------------------------
// E3 phần 1: hai tool cùng chữ ký (một tham số `query: string`).
// Tên "search" / "lookup" cố ý mơ hồ để chỉ còn description phân biệt được hai tool.
// ---------------------------------------------------------------------------

const QUERY_SCHEMA: Anthropic.Tool.InputSchema = {
  type: "object",
  properties: { query: { type: "string" } },
  required: ["query"],
};

/** Phiên bản mơ hồ: hai description giống hệt nhau. */
export const VAGUE_TOOLS: Anthropic.Tool[] = [
  { name: "search", description: "Use this to find information.", input_schema: QUERY_SCHEMA },
  { name: "lookup", description: "Use this to find information.", input_schema: QUERY_SCHEMA },
];

/** Phiên bản cụ thể: nêu domain, input mẫu, và một exclusion condition (khi nào KHÔNG dùng). */
export const SPECIFIC_TOOLS: Anthropic.Tool[] = [
  {
    name: "search",
    description:
      "Search customer ORDERS: order status, items, returns and delivery. " +
      "Input is an order ID (e.g. A1001) or keywords about orders. " +
      "Do not use this for customer profile data (email, phone, address); use lookup for that.",
    input_schema: QUERY_SCHEMA,
  },
  {
    name: "lookup",
    description:
      "Look up a CUSTOMER PROFILE: name, email, phone number, address. " +
      "Input is a customer name or customer ID (e.g. C-17). " +
      "Do not use this for questions about orders; use search for that.",
    input_schema: QUERY_SCHEMA,
  },
];

// ---------------------------------------------------------------------------
// E3 phần 2: cùng một tool, chỉ khác order_id là required hay optional.
// Description giữ nguyên ở cả hai bản để biến duy nhất là `required`.
// ---------------------------------------------------------------------------

function orderStatusTool(required: boolean): Anthropic.Tool {
  return {
    name: "get_order_status",
    description:
      "Look up the status of a customer order. Returns status and tracking number. " +
      "Order IDs look like 'A' followed by 4 digits, e.g. A1001.",
    input_schema: {
      type: "object",
      properties: { order_id: { type: "string", description: "Order ID, e.g. A1001" } },
      required: required ? ["order_id"] : [],
    },
  };
}

export const ORDER_ID_REQUIRED_TOOL = orderStatusTool(true);
export const ORDER_ID_OPTIONAL_TOOL = orderStatusTool(false);
