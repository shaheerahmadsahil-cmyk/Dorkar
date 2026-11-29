import { prisma } from "./prisma";

export interface DeleteProductResult {
  status: 200 | 404 | 409;
  action?: "DELETED" | "ARCHIVED";
  message?: string;
  error?: string;
}

async function cleanupOrphanedMediaAssets(imageUrls: string[]) {
  const mediaIds = imageUrls
    .map((url) => {
      const m = url.match(/\/api\/media\/([a-zA-Z0-9_-]+)/);
      return m ? m[1] : null;
    })
    .filter((id): id is string => Boolean(id));

  if (mediaIds.length === 0) return;

  for (const mediaId of mediaIds) {
    const mediaPath = `/api/media/${mediaId}`;
    const [otherProductRef, storeLogoRef, storeBannerRef, bannerRef, categoryRef] = await Promise.all([
      prisma.product.count({ where: { images: { has: mediaPath } } }),
      prisma.store.count({ where: { logoUrl: mediaPath } }),
      prisma.store.count({ where: { bannerUrl: mediaPath } }),
      prisma.banner.count({ where: { imageUrl: mediaPath } }),
      prisma.category.count({ where: { imageUrl: mediaPath } }),
    ]);

    if (otherProductRef === 0 && storeLogoRef === 0 && storeBannerRef === 0 && bannerRef === 0 && categoryRef === 0) {
      await prisma.mediaAsset.deleteMany({ where: { id: mediaId } }).catch(() => {});
    }
  }
}

export async function deleteOrArchiveProduct(params: {
  productId: string;
  allowArchive?: boolean;
}): Promise<DeleteProductResult> {
  const { productId, allowArchive = true } = params;

  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true, name: true, images: true },
  });

  if (!product) {
    return { status: 404, error: "Product not found." };
  }

  const [orderItemCount, purchaseItemCount] = await Promise.all([
    prisma.orderItem.count({ where: { productId } }),
    prisma.purchaseItem.count({ where: { productId } }),
  ]);

  if (orderItemCount > 0 || purchaseItemCount > 0) {
    if (!allowArchive) {
      return {
        status: 409,
        error: `"${product.name}" cannot be permanently deleted because it is referenced by existing orders or purchases. Archive it instead.`,
      };
    }

    await prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id: productId },
        data: {
          isActive: false,
          isFeatured: false,
          isTrending: false,
          isNewArrival: false,
          isBestSeller: false,
          isDailyEssential: false,
          isFlashSale: false,
          stock: 0,
        },
      });
      await tx.cartItem.deleteMany({ where: { productId } });
      await tx.wishlistItem.deleteMany({ where: { productId } });
    });

    return {
      status: 200,
      action: "ARCHIVED",
      message: `"${product.name}" is linked to existing orders/purchases, so it was archived and removed from sale while preserving order history.`,
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.cartItem.deleteMany({ where: { productId } });
    await tx.wishlistItem.deleteMany({ where: { productId } });
    await tx.product.delete({ where: { id: productId } });
  });

  await cleanupOrphanedMediaAssets(product.images).catch(() => {});

  return {
    status: 200,
    action: "DELETED",
    message: `"${product.name}" permanently deleted.`,
  };
}
