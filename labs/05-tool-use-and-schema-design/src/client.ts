// Client dùng chung và hàm chạy thí nghiệm có báo lỗi dễ hiểu.
import Anthropic from "@anthropic-ai/sdk";

export const MODEL = process.env.MODEL ?? "claude-haiku-5-5";

// new Anthropic() tự đọc credential từ môi trường (ANTHROPIC_API_KEY, ...).
// Không bao giờ hardcode key trong code. Constructor không kiểm tra key;
// lỗi thiếu credential chỉ xuất hiện khi gửi request đầu tiên.
export const client = new Anthropic();

// Haiku 5.5 bật adaptive thinking mặc định. Lab này muốn quan sát output token
// "sạch" (chỉ text), nên tắt thinking. Haiku 5.5 cho phép tắt ở effort mặc định (medium).
// Opus 5.5 KHÔNG cho tắt (400), nên với model khác ta không gửi field này.
// Thinking là chủ đề của lab 04, không phải lab này.
export const THINKING_OFF: { thinking?: Anthropic.ThinkingConfigParam } =
  MODEL.startsWith("claude-haiku-5") ? { thinking: { type: "disabled" } } : {};

/**
 * SDK ném Error thường (không phải APIError) khi không tìm thấy credential nào, trước khi gửi request.
 * So khớp đúng câu thông báo đó thay vì regex rộng như "auth", để không nuốt nhầm lỗi khác.
 * Nếu SDK đổi câu này, lỗi gốc vẫn được in ra ở nhánh else, nên không mất thông tin.
 */
function isMissingCredential(err: unknown): boolean {
  return (
    err instanceof Error &&
    !(err instanceof Anthropic.APIError) &&
    err.message.startsWith("Could not resolve authentication method")
  );
}

/** Chạy main(), và đổi lỗi thiếu hoặc sai credential thành hướng dẫn ngắn thay vì stack trace. */
export function runExperiment(main: () => Promise<void>) {
  console.log(`Model: ${MODEL}${THINKING_OFF.thinking ? " (thinking disabled)" : ""}\n`);
  main().catch((err: unknown) => {
    if (err instanceof Anthropic.AuthenticationError) {
      console.error("API key không hợp lệ (401). Kiểm tra lại ANTHROPIC_API_KEY.");
    } else if (isMissingCredential(err)) {
      console.error("Không tìm thấy credential. Đặt biến môi trường ANTHROPIC_API_KEY rồi chạy lại (xem README › Setup).");
    } else {
      console.error(err);
    }
    process.exitCode = 1;
  });
}
