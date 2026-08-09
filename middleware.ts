export { default } from "next-auth/middleware";

export const config = {
  matcher: ["/agent/:path*", "/customer/:path*"],
};
