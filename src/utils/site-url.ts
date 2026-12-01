export const getSiteBaseUrl = () => {
  // Links shared from a preview should stay on that preview.
  if (typeof window !== "undefined") {
    return window.location.origin;
  }

  const envBaseUrl = process.env.NEXT_PUBLIC_BASE_URL?.trim();
  if (envBaseUrl) {
    return envBaseUrl.replace(/\/+$/, "");
  }

  return "";
};

export const buildCaptionShareUrl = (captionId: string) => {
  const baseUrl = getSiteBaseUrl();
  if (!baseUrl) {
    return `/caption/${captionId}`;
  }
  return `${baseUrl}/caption/${captionId}`;
};
