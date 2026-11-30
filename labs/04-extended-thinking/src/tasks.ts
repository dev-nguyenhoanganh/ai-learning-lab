// Hai task dùng chung cho các thí nghiệm, kèm bộ chấm deterministic.
// Đáp án được kiểm tra bằng code, không cần LLM-as-judge.

const PEOPLE = ["A", "B", "C", "D", "E", "F"] as const;

type Order = string[]; // ví dụ ["B","C","F","E","A","D"]: index 0 là ghế 1

const seat = (order: Order, person: string) => order.indexOf(person) + 1;

// Mỗi ràng buộc gồm câu chữ gửi cho model và hàm kiểm tra tương ứng.
// Giữ chúng cạnh nhau để prompt và grader không lệch nhau.
const CONSTRAINTS: Array<{ text: string; check: (o: Order) => boolean }> = [
  { text: "A does not sit at either end.", check: (o) => seat(o, "A") !== 1 && seat(o, "A") !== 6 },
  { text: "B sits immediately to the left of C.", check: (o) => seat(o, "B") === seat(o, "C") - 1 },
  { text: "D sits somewhere to the right of E.", check: (o) => seat(o, "D") > seat(o, "E") },
  { text: "F does not sit next to A.", check: (o) => Math.abs(seat(o, "F") - seat(o, "A")) !== 1 },
  { text: "E sits in an even-numbered seat.", check: (o) => seat(o, "E") % 2 === 0 },
  { text: "C is not in seat 6.", check: (o) => seat(o, "C") !== 6 },
  { text: "D does not sit next to C.", check: (o) => Math.abs(seat(o, "D") - seat(o, "C")) !== 1 },
  { text: "F is not in seat 1.", check: (o) => seat(o, "F") !== 1 },
  { text: "A is not in seat 3.", check: (o) => seat(o, "A") !== 3 },
];

export const HARD_TASK = {
  name: "seating (hard)",
  prompt: [
    "Six people A, B, C, D, E, F sit in seats 1 to 6 in a single row (seat 1 is the leftmost).",
    "Constraints:",
    ...CONSTRAINTS.map((c, i) => `${i + 1}. ${c.text}`),
    "",
    "Give the seating order from seat 1 to seat 6.",
    "End your reply with exactly one line in the form: ANSWER: <six letters>, for example ANSWER: ABCDEF",
  ].join("\n"),
  grade(answer: string | null): boolean {
    if (!answer || !/^[A-F]{6}$/.test(answer)) return false;
    const order = answer.split("");
    if (new Set(order).size !== 6) return false;
    return CONSTRAINTS.every((c) => c.check(order));
  },
};

export const EASY_TASK = {
  name: "ticket classification (easy)",
  prompt: [
    "Classify this support ticket as exactly one of: bug, feature, question.",
    "",
    'Ticket: "The app crashes every time I click the Export button."',
    "",
    "End your reply with exactly one line in the form: ANSWER: <label>",
  ].join("\n"),
  grade(answer: string | null): boolean {
    return answer?.toLowerCase() === "bug";
  },
};

/** Lấy giá trị sau dòng `ANSWER:` cuối cùng; trả null nếu không có. */
export function parseAnswer(text: string): string | null {
  const matches = [...text.matchAll(/^\s*\**ANSWER:\**\s*(\S+?)\.?\s*$/gim)];
  // Model có thể bọc dòng trong markdown (**ANSWER: X**), nên bỏ dấu `*`.
  return matches.length ? matches[matches.length - 1][1].replace(/\*/g, "") : null;
}

/** Brute-force mọi hoán vị. Chỉ dùng trong test để chứng minh bài toán có lời giải. */
export function allSolutions(): string[] {
  const out: string[] = [];
  const permute = (rest: string[], acc: string[]) => {
    if (rest.length === 0) {
      if (CONSTRAINTS.every((c) => c.check(acc))) out.push(acc.join(""));
      return;
    }
    rest.forEach((p, i) => permute([...rest.slice(0, i), ...rest.slice(i + 1)], [...acc, p]));
  };
  permute([...PEOPLE], []);
  return out;
}
