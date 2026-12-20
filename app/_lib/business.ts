/** 푸터와 검색엔진에 공개하는 사업장 주소를 같은 항목에서 조합한다. */
const address = {
  addressCountry: "KR",
  addressRegion: "경상북도",
  addressLocality: "구미시",
  streetAddress: "산호대로35길 17, 201호(옥계동)",
} as const;

export const business = {
  name: "바톤",
  alternateName: "Baton",
  representative: "이선희",
  registrationNumber: "688-97-01852",
  agencyRegistrationNumber: "제2026-5080377-14-5-00004호",
  address,
  fullAddress: `${address.addressRegion} ${address.addressLocality} ${address.streetAddress}`,
} as const;

const phone = "010-7709-5383";
const email = "hellobaton26@gmail.com";

/** 국내 표시 번호를 기준으로 전화 링크와 구조화 데이터용 국제 번호를 만든다. */
export const support = {
  phone,
  email,
  phoneHref: `tel:${phone.replaceAll("-", "")}`,
  emailHref: `mailto:${email}`,
  internationalPhone: phone.replace(/^0/, "+82-"),
} as const;
