// Client dùng chung và hàm chạy thí nghiệm có báo lỗi dễ hiểu.
import Anthropic from "@anthropic-ai/sdk";

// Mặc định Haiku 5.5 cho rẻ. Đặt MODEL=claude-opus-5-5 để so sánh hành vi (xem README › Theory).
export const MODEL = process.env.MODEL ?? "claude-haiku-5-5";

// new Anthropic() tự đọc credential từ môi trường (ANTHROPIC_API_KEY, ...).
// Không bao giờ hardcode key trong code.
export const client = new Anthropic();

/** Chạy main(), và đổi lỗi thiếu hoặc sai credential thành hướng dẫn ngắn thay vì stack trace. */
export function runExperiment(main: () => Promise<void>) {
  main().catch((err: unknown) => {
    if (err instanceof Anthropic.AuthenticationError) {
      console.error("API key không hợp lệ (401). Kiểm tra lại ANTHROPIC_API_KEY.");
    } else if (err instanceof Error && /api[_ ]?key|credential|auth/i.test(err.message) && !(err instanceof Anthropic.APIError)) {
      console.error("Không tìm thấy credential. Đặt biến môi trường ANTHROPIC_API_KEY rồi chạy lại (xem README › Setup).");
    } else {
      console.error(err);
    }
    process.exitCode = 1;
  });
}

/** Đo thời gian (ms) của một lời gọi API. */
export async function timed<T>(fn: () => Promise<T>): Promise<{ result: T; ms: number }> {
  const start = performance.now();
  const result = await fn();
  return { result, ms: Math.round(performance.now() - start) };
}
