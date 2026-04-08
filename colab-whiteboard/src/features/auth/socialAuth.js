import { FaApple, FaGithub, FaGoogle, FaMicrosoft } from "react-icons/fa";

export const SOCIAL_PROVIDERS = [
  { id: "google", label: "Google", icon: FaGoogle },
  { id: "github", label: "GitHub", icon: FaGithub },
  { id: "microsoft", label: "Microsoft", icon: FaMicrosoft },
  { id: "apple", label: "Apple", icon: FaApple },
];

// Returns a provider OAuth URL when REACT_APP_API_URL is configured.
export const getSocialAuthUrl = (providerId) => {
  const baseUrl = process.env.REACT_APP_API_URL;
  if (!baseUrl) {
    return null;
  }

  try {
    return new URL(`/auth/${providerId}`, baseUrl).toString();
  } catch {
    return null;
  }
};
