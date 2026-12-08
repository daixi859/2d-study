/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 24 章的“可执行教材”：把平移、旋转、缩放与剪切压进一个 3×3 仿射矩阵。
 * 采用列向量约定 p' = M · p，矩阵按行优先展开：
 *
 *   [ m0 m1 m2 ]   [ a c e ]
 *   [ m3 m4 m5 ] = [ b d f ]
 *   [ m6 m7 m8 ]   [ 0 0 1 ]
 *
 * x' = m0·x + m1·y + m2；y' = m3·x + m4·y + m5。
 * 与 Canvas 一致：x 向右、y 向下，正角度在屏幕上顺时针旋转。
 */
import type { Vec2 } from "./vec2";

/** 行优先的 3×3 矩阵；二维仿射变换的底行固定为 [0, 0, 1]。 */
export type Mat3 = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

/** 单位矩阵：点经过它不变。 */
export const IDENTITY_MATRIX: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

/** 行列式小于这个值时视为不可逆，避免浮点噪声把压扁的图形当成可逆。 */
const SINGULAR_EPSILON = 1e-9;

/** 平移矩阵：把点移动 (tx, ty)。 */
export function translationMatrix(tx: number, ty: number): Mat3 {
  return [1, 0, tx, 0, 1, ty, 0, 0, 1];
}

/**
 * 旋转矩阵，角度单位为弧度。
 * Canvas 的 y 轴向下，所以正角度在屏幕上看起来是顺时针。
 */
export function rotationMatrix(radians: number): Mat3 {
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return [cos, -sin, 0, sin, cos, 0, 0, 0, 1];
}

/** 缩放矩阵；省略 sy 时按等比缩放。 */
export function scalingMatrix(sx: number, sy: number = sx): Mat3 {
  return [sx, 0, 0, 0, sy, 0, 0, 0, 1];
}

/**
 * 剪切矩阵：kx 沿 x 轴、ky 沿 y 轴。
 * kx > 0 时，局部 y 越大，点越向右偏；ky > 0 时，局部 x 越大，点越向下偏。
 */
export function shearMatrix(kx = 0, ky = 0): Mat3 {
  return [1, kx, 0, ky, 1, 0, 0, 0, 1];
}

/** 矩阵乘法：先应用 right，再应用 left。 */
export function multiplyMatrices(left: Mat3, right: Mat3): Mat3 {
  const [a, b, c, d, e, f, g, h, i] = left;
  const [j, k, l, m, n, o, p, q, r] = right;

  return [
    a * j + b * m + c * p,
    a * k + b * n + c * q,
    a * l + b * o + c * r,
    d * j + e * m + f * p,
    d * k + e * n + f * q,
    d * l + e * o + f * r,
    g * j + h * m + i * p,
    g * k + h * n + i * q,
    g * l + h * o + i * r,
  ];
}

/**
 * 按参数从左到右组合矩阵：compose(A, B, C) = A · B · C。
 * 应用到一个点时，顺序相反：先过 C，再过 B，最后过 A。
 * 例如 compose(T, R, S) 就是常见的 TRS：先缩放、再旋转、最后平移。
 */
export function composeMatrices(...matrices: Mat3[]): Mat3 {
  return matrices.reduce(
    (result, matrix) => multiplyMatrices(result, matrix),
    IDENTITY_MATRIX,
  );
}

/** 把矩阵应用到二维点；齐次坐标的 w 固定为 1。 */
export function applyMatrix(matrix: Mat3, point: Vec2): Vec2 {
  return {
    x: matrix[0] * point.x + matrix[1] * point.y + matrix[2],
    y: matrix[3] * point.x + matrix[4] * point.y + matrix[5],
  };
}

/** 3×3 行列式；对二维仿射矩阵，它等于线性部分 ad − bc。 */
export function determinant(matrix: Mat3): number {
  const [a, b, c, d, e, f, g, h, i] = matrix;
  return (
    a * (e * i - f * h) -
    b * (d * i - f * g) +
    c * (d * h - e * g)
  );
}

/**
 * 求逆矩阵。行列式接近 0 时返回 null：图形被压扁到一条线或一个点，
 * 世界坐标无法唯一还原成局部坐标。
 */
export function invertMatrix(matrix: Mat3): Mat3 | null {
  const [a, b, c, d, e, f, g, h, i] = matrix;
  const det = determinant(matrix);
  if (!Number.isFinite(det) || Math.abs(det) < SINGULAR_EPSILON) {
    return null;
  }

  const inv = 1 / det;
  return [
    (e * i - f * h) * inv,
    (c * h - b * i) * inv,
    (b * f - c * e) * inv,
    (f * g - d * i) * inv,
    (a * i - c * g) * inv,
    (c * d - a * f) * inv,
    (d * h - e * g) * inv,
    (b * g - a * h) * inv,
    (a * e - b * d) * inv,
  ];
}
