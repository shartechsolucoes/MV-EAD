import { useState } from "react";
import { FiBookOpen } from "react-icons/fi";
import { API_URL } from "./api";

/** Imagem do curso (a mesma do site); sem ela, ou se não carregar, fica o ícone. */
export function CourseCover({ imageId, large }: { imageId: number | null | undefined; large?: boolean }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className={large ? "cover is-large" : "cover"}>
      <FiBookOpen size={large ? 26 : 18} />
      {imageId && !failed && <img src={`${API_URL}/images/${imageId}`} alt="" onError={() => setFailed(true)} />}
    </span>
  );
}
