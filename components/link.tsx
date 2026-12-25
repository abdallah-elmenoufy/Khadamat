import NextLink from "next/link";

/** Every page is private and rendered on request, so loading links ahead of a tap would spend the free hosting plan for nothing. */
export default function Link(props: React.ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={false} {...props} />;
}
