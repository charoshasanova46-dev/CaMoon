"use client";

import NextLink from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, type ComponentProps } from "react";
import { demoQuery, withDemoPath } from "@/lib/demo";
import { hashTicket, withDemoHash } from "./demo-session";
import { useI18n } from "./i18n";

function useAppPath() {
  const { localizePath } = useI18n();
  const inherited = useSearchParams().get(demoQuery) === "1";
  return useCallback((href: string, demo?: boolean) => withDemoHash(localizePath(demo === undefined && !inherited ? href : withDemoPath(href, demo ?? inherited)), hashTicket()), [localizePath, inherited]);
}

type LocalizedLinkProps = Omit<ComponentProps<typeof NextLink>, "href"> & { href: string; demo?: boolean };
export default function LocalizedLink({ href, demo, ...props }: LocalizedLinkProps) {
  const appPath = useAppPath();
  return <NextLink {...props} href={appPath(href, demo)}/>;
}

type Router = ReturnType<typeof useRouter>;
type Options = NonNullable<Parameters<Router["push"]>[1]> & { demo?: boolean };
export function useLocalizedRouter() {
  const router = useRouter();
  const appPath = useAppPath();
  return useMemo(() => ({
    push: (path: string, { demo, ...options }: Options = {}) => router.push(appPath(path, demo), options),
    replace: (path: string, { demo, ...options }: Options = {}) => router.replace(appPath(path, demo), options),
    refresh: () => router.refresh(),
  }), [router, appPath]);
}
