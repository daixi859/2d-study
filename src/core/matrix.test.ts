/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import {
  IDENTITY_MATRIX,
  applyMatrix,
  composeMatrices,
  determinant,
  invertMatrix,
  multiplyMatrices,
  rotationMatrix,
  scalingMatrix,
  shearMatrix,
  translationMatrix,
  type Mat3,
} from "./matrix";
import type { Vec2 } from "./vec2";

function expectPoint(actual: Vec2, expected: Vec2): void {
  expect(actual.x).toBeCloseTo(expected.x);
  expect(actual.y).toBeCloseTo(expected.y);
}

function expectMatrix(actual: Mat3 | null, expected: Mat3): void {
  expect(actual).not.toBeNull();
  for (let i = 0; i < expected.length; i += 1) {
    expect(actual?.[i]).toBeCloseTo(expected[i]);
  }
}

describe("3×3 仿射矩阵", () => {
  it("单位矩阵不改变点", () => {
    expectPoint(applyMatrix(IDENTITY_MATRIX, { x: 12, y: -7 }), {
      x: 12,
      y: -7,
    });
  });

  it("平移矩阵加上位移", () => {
    const matrix = translationMatrix(100, 50);
    expectPoint(applyMatrix(matrix, { x: 10, y: -8 }), { x: 110, y: 42 });
  });

  it("Canvas 中正 90° 把 +x 转到 +y", () => {
    const matrix = rotationMatrix(Math.PI / 2);
    expectPoint(applyMatrix(matrix, { x: 1, y: 0 }), { x: 0, y: 1 });
    expectPoint(applyMatrix(matrix, { x: 0, y: 1 }), { x: -1, y: 0 });
  });

  it("缩放矩阵可以非等比", () => {
    expectPoint(
      applyMatrix(scalingMatrix(2, 3), { x: 5, y: 4 }),
      { x: 10, y: 12 },
    );
    expectPoint(applyMatrix(scalingMatrix(2), { x: 5, y: 4 }), {
      x: 10,
      y: 8,
    });
  });

  it("x 剪切让 y 越大偏移越多，y 剪切让 x 越大偏移越多", () => {
    expectPoint(applyMatrix(shearMatrix(0.5), { x: 2, y: 4 }), {
      x: 4,
      y: 4,
    });
    expectPoint(applyMatrix(shearMatrix(0, 0.5), { x: 2, y: 4 }), {
      x: 2,
      y: 5,
    });
  });

  it("TRS 组合按右到左应用：先缩放、再旋转、最后平移", () => {
    const matrix = composeMatrices(
      translationMatrix(100, 50),
      rotationMatrix(Math.PI / 2),
      scalingMatrix(2),
    );
    expectPoint(applyMatrix(matrix, { x: 10, y: 0 }), { x: 100, y: 70 });
  });

  it("交换组合顺序会改变结果", () => {
    const translateThenScale = composeMatrices(
      scalingMatrix(2),
      translationMatrix(100, 0),
    );
    expectPoint(applyMatrix(translateThenScale, { x: 10, y: 0 }), {
      x: 220,
      y: 0,
    });
  });

  it("与单位矩阵相乘不变", () => {
    const matrix = composeMatrices(
      translationMatrix(12, -4),
      rotationMatrix(0.3),
      shearMatrix(0.2),
      scalingMatrix(1.4, 0.7),
    );
    expectMatrix(multiplyMatrices(matrix, IDENTITY_MATRIX), matrix);
    expectMatrix(multiplyMatrices(IDENTITY_MATRIX, matrix), matrix);
  });

  it("没有参数时组合得到单位矩阵", () => {
    expectMatrix(composeMatrices(), IDENTITY_MATRIX);
  });

  it("行列式给出线性部分的面积倍率", () => {
    expect(determinant(IDENTITY_MATRIX)).toBeCloseTo(1);
    expect(determinant(scalingMatrix(2, 3))).toBeCloseTo(6);
    expect(determinant(rotationMatrix(0.7))).toBeCloseTo(1);
    expect(determinant(shearMatrix(0.8))).toBeCloseTo(1);
    expect(determinant(shearMatrix(0, -0.3))).toBeCloseTo(1);
    expect(determinant(shearMatrix(0.8, -0.3))).toBeCloseTo(1 + 0.8 * 0.3);
    expect(determinant(translationMatrix(50, 90))).toBeCloseTo(1);
  });

  it("逆矩阵把平移撤销", () => {
    const inverse = invertMatrix(translationMatrix(100, 50));
    expectMatrix(inverse, [1, 0, -100, 0, 1, -50, 0, 0, 1]);
    expectPoint(applyMatrix(inverse as Mat3, { x: 110, y: 60 }), {
      x: 10,
      y: 10,
    });
  });

  it("旋转与它的逆矩阵互相抵消", () => {
    const matrix = rotationMatrix(Math.PI / 2);
    const inverse = invertMatrix(matrix);
    expectPoint(applyMatrix(inverse as Mat3, { x: 0, y: 5 }), {
      x: 5,
      y: 0,
    });
    expectMatrix(multiplyMatrices(matrix, inverse as Mat3), IDENTITY_MATRIX);
    expectMatrix(multiplyMatrices(inverse as Mat3, matrix), IDENTITY_MATRIX);
  });

  it("复合变换的逆矩阵把世界点还原成局部点", () => {
    const matrix = composeMatrices(
      translationMatrix(120, 40),
      rotationMatrix(0.7),
      shearMatrix(0.35),
      scalingMatrix(1.4, 0.6),
    );
    const local = { x: 23, y: -11 };
    const world = applyMatrix(matrix, local);
    const inverse = invertMatrix(matrix);

    expect(inverse).not.toBeNull();
    expectPoint(applyMatrix(inverse as Mat3, world), local);
    expectMatrix(multiplyMatrices(matrix, inverse as Mat3), IDENTITY_MATRIX);
  });

  it("行列式为 0 的矩阵不可逆", () => {
    expect(determinant(scalingMatrix(0, 2))).toBeCloseTo(0);
    expect(invertMatrix(scalingMatrix(0, 2))).toBeNull();
    expect(invertMatrix(scalingMatrix(0, 0))).toBeNull();
  });
});
