export const BLANKETS_IMAGE_PATH = "/cat_blankets-v2.webp";
export const WOOLLEN_BEDSHEET_IMAGE_PATH = "/cat_woollen_bedsheet.webp";

const isWoollenBedsheet = (categoryName) => {
  const normalizedName = String(categoryName || "").toLowerCase();
  return normalizedName.includes("wool") || normalizedName.includes("wollen");
};

export function getProductCategoryImage(categoryName) {
  const normalizedName = String(categoryName || "").toLowerCase();

  if (isWoollenBedsheet(normalizedName)) {
    return WOOLLEN_BEDSHEET_IMAGE_PATH;
  }

  if (normalizedName.includes("blanket")) {
    return BLANKETS_IMAGE_PATH;
  }

  return "";
}

export function replaceLegacyCategoryImage(color) {
  const categoryImage = getProductCategoryImage(color?.bedType);
  if (!categoryImage || !Array.isArray(color?.images)) return color;

  const images = color.images.map((imagePath) =>
    imagePath === "/cat_blankets.png" ? categoryImage : imagePath
  );

  return images.some((imagePath, index) => imagePath !== color.images[index])
    ? { ...color, images }
    : color;
}
