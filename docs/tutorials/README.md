# 3DParter tutorials

Nine short lessons, each about a minute long. Do the first one first; after that, pick what you need.
Click a picture to watch the video, or a title to read the steps.
The presenter in the videos is AI-generated; the app footage is real. Everything happens in the [app in your browser](https://opivankristovi.github.io/3dparter/), with no account and no install.

**Start here**

| | |
| --- | --- |
| [![A box with one rounded edge](images/01-first-part.webp)](https://share.synthesia.io/b20ad35b-9a45-481e-bca2-df27abcb176c)<br>**[1. Your first part](#1-your-first-part)** · [▶ Video](https://share.synthesia.io/b20ad35b-9a45-481e-bca2-df27abcb176c) | [![A fully defined rectangle, 60 by 20 mm](images/02-sketches.webp)](https://share.synthesia.io/6dc51c1f-1cd7-4f73-a9b8-71376c58e9e6)<br>**[2. Sketches that hold](#2-sketches-that-hold)** · [▶ Video](https://share.synthesia.io/6dc51c1f-1cd7-4f73-a9b8-71376c58e9e6) |
| [![A hollow tray with round corners](images/03-round-and-hollow.webp)](https://share.synthesia.io/a159a5e3-77d6-4cc0-aa85-3fe2e3fb57b5)<br>**[3. Round and hollow](#3-round-and-hollow)** · [▶ Video](https://share.synthesia.io/a159a5e3-77d6-4cc0-aa85-3fe2e3fb57b5) | [![A box whose width comes from a variable](images/04-change-your-mind.webp)](https://share.synthesia.io/3a97dcb1-6740-48e2-8ac1-eff28043f507)<br>**[4. Change your mind](#4-change-your-mind)** · [▶ Video](https://share.synthesia.io/3a97dcb1-6740-48e2-8ac1-eff28043f507) |
| [![A plate with the raised name ROBIN](images/05-put-your-name-on-it.webp)](https://share.synthesia.io/354ec9f8-801e-4803-929d-aa699ba2042d)<br>**[5. Put your name on it](#5-put-your-name-on-it)** · [▶ Video](https://share.synthesia.io/354ec9f8-801e-4803-929d-aa699ba2042d) | [![An imported bracket with a new screw hole](images/06-fix-an-stl.webp)](https://share.synthesia.io/35847f7c-8ec0-4ad6-ac2b-abc9e72e4218)<br>**[6. Fix a downloaded STL](#6-fix-a-downloaded-stl)** · [▶ Video](https://share.synthesia.io/35847f7c-8ec0-4ad6-ac2b-abc9e72e4218) |

**Advanced**

| | |
| --- | --- |
| [![A hollow vase](images/07-spin-a-vase.webp)](https://share.synthesia.io/395729ad-489e-440a-ac37-09e47a3b646e)<br>**[7. Spin a vase](#7-spin-a-vase)** · [▶ Video](https://share.synthesia.io/395729ad-489e-440a-ac37-09e47a3b646e) | [![A round plate with six holes](images/08-one-hole-becomes-six.webp)](https://share.synthesia.io/2f6e1f4b-82c3-422e-9b17-e7543fd08463)<br>**[8. One hole becomes six](#8-one-hole-becomes-six)** · [▶ Video](https://share.synthesia.io/2f6e1f4b-82c3-422e-9b17-e7543fd08463) |
| [![A hollow adapter from a wide to a narrow circle](images/09-join-two-hoses.webp)](https://share.synthesia.io/3190c16b-a4e9-436d-bd75-8fc1424ad9fc)<br>**[9. Join two hoses](#9-join-two-hoses)** · [▶ Video](https://share.synthesia.io/3190c16b-a4e9-436d-bd75-8fc1424ad9fc) | |

## 1. Your first part

From an empty page to a part you can print.

**[▶ Watch the video](https://share.synthesia.io/b20ad35b-9a45-481e-bca2-df27abcb176c)**

1. Open 3DParter and press **New project**.
2. Press **R** for rectangle and click the ground plane.
3. Click once to place a corner. Type `40`, press Tab, type `20`, press Enter.
4. Press **Finish sketch**, then **E** for extrude. Type `10` and press Enter.
5. Press **G** for fillet and click an edge. Type `2` in the **Radius** box and press Enter.
6. Press **Export**, choose **STL**, and save the file.

**Try next:** go back to the sketch and change the 40 to 60.

## 2. Sketches that hold

A sketch that keeps its shape when you change it.

**[▶ Watch the video](https://share.synthesia.io/6dc51c1f-1cd7-4f73-a9b8-71376c58e9e6)**

1. Press **R**, click the ground plane, and click a spot away from the centre. Type `40`, Tab, `20`, Enter.
2. Look at the status below the sketch: under-defined. The size is fixed, but the rectangle can still slide.
3. Click a corner, hold Shift, and click the centre point. Choose **Coincident**. Now it is fully defined.
4. Double-click the 40, type `60`, press Enter. The corner stays where you pinned it.
5. Click the bottom line and press **V** for vertical. That conflicts, so 3DParter tells you and leaves the sketch as it was.

**Try next:** draw a circle inside it, and pin that down too.

## 3. Round and hollow

A plain box becomes a neat little tray.

**[▶ Watch the video](https://share.synthesia.io/a159a5e3-77d6-4cc0-aa85-3fe2e3fb57b5)**

1. Start with a box of 40 by 20, 10 mm tall (see [lesson 1](#1-your-first-part)).
2. Press **G** for fillet and click the four upright corner edges. Turn the part to reach the one at the back. Set the radius to `4` and press Enter.
3. Press **S** for shell and click the top face. Set the thickness to `2` and press Enter.
4. Press **K** for chamfer and click the outer edge of the rim. Set the distance to `1` and press Enter.

**Try next:** click **Shell** in the history and try a thinner wall.

## 4. Change your mind

Change a finished part without starting over.

**[▶ Watch the video](https://share.synthesia.io/3a97dcb1-6740-48e2-8ac1-eff28043f507)**

1. Start with a box with one rounded edge. Its history on the right lists every step.
2. Click **Extrude 1**, change the distance from 10 to `20`, and press Enter. The rounded edge moves along.
3. Open the **Variables** tab and press **Add variable**. Call it `width` and set it to `40`.
4. Go back to the history and double-click **Sketch 1**. Double-click the 40, type `width`, press Enter, then press **Finish sketch**.
5. Open **Variables** again and change `width` to `60`. The whole part follows.

**Try next:** use the same variable in a second dimension.

## 5. Put your name on it

Raised or engraved text on a part.

**[▶ Watch the video](https://share.synthesia.io/354ec9f8-801e-4803-929d-aa699ba2042d)**

1. Start with a flat plate. Press **I** for text, click the top of the plate, then click where the name should start.
2. Type a name, set the size to `10`, and press **Apply**. Then press **Finish sketch**.
3. Press **E** for extrude and click a letter; that selects the whole name. Set the distance to `2`, choose **Join**, and press **Apply**.
4. For engraved letters instead, click **Extrude 2** in the history. Choose **Flip**, choose **Cut**, set the distance to `1`, and press **Apply**.

**Try next:** bend the text along a circle.

## 6. Fix a downloaded STL

Add a screw hole to an STL file.

**[▶ Watch the video](https://share.synthesia.io/35847f7c-8ec0-4ad6-ac2b-abc9e72e4218)**

1. Open a new project and press **Import**. Choose your STL file and press **Import** again. The mesh becomes a solid you can edit.
2. The mesh has to be closed, with no more than 20,000 triangles. If it has gaps, 3DParter tells you.
3. Press **C** for circle and click the face you want to drill. Click the spot, type `5`, press Enter, then press **Finish sketch**.
4. Press **E** for extrude and click the circle. Choose **Cut**, then **Through all**, and press **Apply**.
5. Press **Export**, choose **STL**, and save the file.

**Try next:** measure your own screw and make the hole a little wider.

## 7. Spin a vase

A flat outline becomes a vase.

**[▶ Watch the video](https://share.synthesia.io/395729ad-489e-440a-ac37-09e47a3b646e)**

1. Press **L** for line and click the front plane. Click the centre, then click straight up. That is the middle of the vase.
2. Click the corners of the outline on the right, one by one, and finish where you started. Press **Finish sketch**.
3. Press **O** for revolve. It spins the outline around the first line you drew. Keep the angle at 360 and press **Apply**.
4. Press **G** for fillet and click the sharp edge around the middle. Set the radius to `5` and press Enter.
5. Press **S** for shell and click the top. Set the thickness to `2` and press Enter.

**Try next:** change the outline in **Sketch 1** and watch the vase follow.

## 8. One hole becomes six

Six holes from one circle.

**[▶ Watch the video](https://share.synthesia.io/2f6e1f4b-82c3-422e-9b17-e7543fd08463)**

1. Start with a round plate. Press **C** for circle, click the top, and click a spot near the edge. Type `6`, press Enter, then press **Finish sketch**.
2. Press **E** for extrude and click the circle. Choose **Both sides**, set the distance to `20`, choose **New**, and press **Apply**. You have a pin.
3. Scroll down to the **Pattern** tool and choose **Circular**. Set the count to `6` and the angle to `60`, and press **Apply**.
4. Press **J** for combine. Click the plate first, then the six pins one by one. Choose **Cut** and press **Apply**.
5. Double-click **Sketch 2**, change the 6 to `8`, and press **Finish sketch**. All six holes grow together.

**Try next:** a linear pattern, for a row of holes.

## 9. Join two hoses

An adapter from a wide hose to a narrow one.

**[▶ Watch the video](https://share.synthesia.io/3190c16b-a4e9-436d-bd75-8fc1424ad9fc)**

1. Press **C** for circle and click the ground plane. Click the centre, type `40`, press Enter, then press **Finish sketch**.
2. Press **P** for plane, set the offset to `40`, and press **Apply**.
3. Press **C** again and click the new plane. Click the same centre, type `24`, press Enter, then press **Finish sketch**.
4. Open the **Loft** tool. Choose **Sketch 1**, then **Sketch 2**, and press **Apply**.
5. Press **S** for shell and click the top. Turn the part over and click the bottom too. Set the thickness to `2` and press Enter.

**Try next:** measure your own hoses and change the circles to fit.
