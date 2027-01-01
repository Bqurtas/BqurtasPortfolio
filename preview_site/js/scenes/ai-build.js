/* =========================================================
   Scene: ai-build — "From pencil to Illustrator" (example Ai)
   The FIRST card of the site, #aiBuild at the top of the home
   (home chunk). One take, scrubbed by the scroll both ways:
     p .00       the first screen (the card's own CSS): a white
                 sheet with its faint construction lines, the
                 pencil resting where the sketch begins, his name
                 as a quiet line, a small scroll cue
     p .015–.34  the pencil sketches his logo, contour by contour
     p .34–.47   it lifts and leaves; an Illustrator window drawn
                 in ink greys opens out from under the sheet's own
                 edges as the sheet moves and becomes its artboard
     p .47–.53   the Rounded Rectangle tool draws the tile
     p .53–.76   the Pen tool runs every contour: anchors land,
                 handles pull out
     p .76–.86   the tile fills, then the letters; the sketch (its
                 template layer) and the construction lines go
     p .85–.95   the selection box comes and goes, the paths let go
     p .95–1     the untouched assets/logo.webp takes the place of
                 the reconstruction (no fade); "Saved", on the
                 pasteboard under the artboard
   The letters are the exact outlines of his Liana logo, filled
   with the logo's own colours sampled from assets/logo.webp; the
   window, the paths, the anchors and the pencil are ink.
   Resting state (CSS without the renderer, and p = 0): the first
   screen. A deck's first card rests at p = 0.
   ========================================================= */
(function sceneAiBuild() {
  'use strict';
  const S = window.__bqScenes;
  if (!S || S.get('ai-build')) return;

  const NS = 'http://www.w3.org/2000/svg';
  /* The logo's own colours, sampled from assets/logo.webp: its tile and its letters. */
  const TILE_FILL = '#1f1f1f';
  const LETTER_FILL = '#ebebeb';
  /* Exact outlines of the logo (catalogue example Ai), in the 1000 x 1000 space of
     assets/logo.webp: the tile, the construction lines of both words, every contour. */
  const LOGO = {"tile":{"x":71,"y":71,"w":857,"h":857,"r":106},"lines":[{"scale":0.21479183747266628,"baseline":429.3,"xheight":382.5,"ascender":343,"left":108,"right":892},{"scale":0.21400147285858784,"baseline":675.1,"xheight":628.4,"ascender":589.1,"left":177,"right":843}],"contours":[{"line":0,"glyph":"B","segs":[["M",329.99,280.86],["C",329.99,276.14,328.06,272.27,324.19,269.48],["C",320.33,266.26,316.03,264.97,311.31,264.97],["C",295.63,265.19,281.23,269.27,267.92,277.64],["C",251.38,288.17,233.55,306.21,214,331.99],["C",206.92,333.06,200.47,334.35,193.38,335.42],["C",184.15,337.14,175.77,339.07,168.04,341.87],["C",150.86,347.45,142.48,354.11,142.48,362.27],["C",142.48,371.08,154.94,376.66,179.42,379.24],["L",142.05,429.07],["C",139.04,428.64,136.04,428.21,132.81,427.14],["C",129.16,425.63,126.37,425.42,124.44,425.42],["C",119.5,425.63,117.35,427.57,117.35,430.79],["C",117.35,433.37,123.15,435.94,134.75,438.74],["C",117.13,459.36,108.11,469.67,108.11,469.88],["C",108.11,471.6,108.76,472.03,109.62,472.03],["C",111.76,472.03,113.91,470.74,116.27,467.95],["L",141.41,439.38],["C",145.92,440.46,157.94,440.88,177.7,440.88],["C",202.41,440.67,229.68,433.8,259.97,420.05],["C",292.83,404.8,308.94,389.55,308.94,373.66],["C",308.94,364.42,299.28,354.75,279.73,344.23],["C",313.02,319.96,329.99,299.12,329.99,280.86]]},{"line":0,"glyph":"B","segs":[["M",320.33,287.09],["C",320.11,294.83,315.6,303.85,306.79,313.94],["C",300.35,321.03,290.04,330.27,275.86,342.3],["C",268.78,340.36,261.9,338.64,254.82,336.5],["C",241.71,333.27,230.76,331.99,221.52,331.99],["C",235.48,313.94,245.36,302.34,250.95,296.76],["C",268.13,280.65,284.03,272.92,299.28,272.92],["C",305.72,272.92,310.66,274.21,314.31,276.78],["C",318.39,280.01,320.33,283.23,320.33,287.09]]},{"line":0,"glyph":"B","segs":[["M",263.41,348.74],["C",258.47,352.61,249.66,356.26,237.42,360.34],["C",221.74,365.92,207.35,369.14,193.81,370],["L",215.94,339.5],["C",226.25,339.93,242.14,342.72,263.41,348.74]]},{"line":0,"glyph":"B","segs":[["M",300.35,377.52],["C",300.35,391.48,287.25,403.94,260.61,415.11],["C",235.27,425.85,209.28,431.43,182.43,431.43],["C",168.9,431.43,157.51,431.22,148.28,430.79],["L",187.37,379.02],["C",218.09,373.44,244.93,364.2,268.35,351.1],["C",272.86,351.1,278.87,354.11,286.82,359.69],["C",295.84,365.71,300.35,371.94,300.35,377.52]]},{"line":0,"glyph":"B","segs":[["M",208.42,339.93],["L",186.08,370.43],["C",180.07,370.43,173.19,369.36,165.25,367],["C",154.94,363.99,150,360.98,150,357.55],["C",150,352.82,156.01,349.17,168.04,346.38],["C",188.87,341.44,202.41,339.5,208.42,339.93]]},{"line":0,"glyph":"a","segs":[["M",418.92,393.85],["C",418.92,393.2,418.7,392.77,418.06,392.77],["C",417.63,392.77,417.2,392.77,416.77,393.2],["C",401.09,404.8,391.64,411.67,387.99,414.04],["C",373.6,423.92,363.28,428.64,357.06,428.64],["C",351.47,428.43,349.11,425.63,349.11,420.48],["C",349.11,418.76,350.18,415.75,352.55,411.67],["C",355.12,407.16,356.2,404.37,356.2,403.3],["C",356.2,401.79,355.34,401.15,353.4,401.15],["C",351.47,400.93,349.11,402.44,346.1,406.09],["C",341.59,411.03,338.58,414.04,336.44,415.54],["C",327.63,421.55,319.47,424.35,312.16,424.35],["C",309.8,424.13,308.94,422.63,308.94,419.62],["C",308.94,414.68,312.59,409.31,319.9,403.3],["C",326.99,397.07,333.64,393.85,339.23,393.85],["C",341.81,394.06,343.52,395.13,344.38,397.28],["C",345.46,399.43,345.67,400.5,345.67,400.5],["C",347.82,400.5,349.32,400.07,351.26,398.57],["C",353.19,397.07,353.83,394.92,353.83,392.34],["C",353.62,389.55,351.26,388.48,345.67,388.48],["C",336.87,388.48,326.56,393.2,314.74,402.01],["C",302.93,411.24,297.34,418.98,297.34,425.21],["C",297.34,427.57,298.63,429.29,301,430.36],["C",303.57,431.86,305.94,432.51,308.94,432.51],["C",312.81,432.51,317.96,431,324.41,427.57],["C",330.64,424.35,335.58,421.34,339.23,418.33],["C",339.66,430.15,343.52,435.73,351.47,435.73],["C",360.92,435.73,372.52,430.57,387.13,420.91],["C",393.14,416.83,403.45,408.67,418.06,396.21],["C",418.92,395.56,418.92,394.92,418.92,393.85]]},{"line":0,"glyph":"r","segs":[["M",497.53,393.63],["C",497.53,392.56,497.32,392.56,496.67,392.56],["C",496.24,392.56,495.6,392.56,495.38,392.56],["C",479.06,405.23,469.18,412.32,465.53,414.68],["C",449.63,424.99,437.6,429.93,429.44,429.93],["C",426.86,429.5,425.15,428.86,423.43,427.35],["C",421.92,425.63,421.06,423.7,421.06,421.77],["C",421.49,418.33,424.29,414.25,430.3,408.67],["C",436.74,402.87,439.54,398.57,439.54,395.13],["C",439.54,392.13,437.39,390.62,433.09,390.62],["C",431.16,390.84,427.08,391.48,421.06,392.77],["C",426,388.26,428.37,384.39,428.37,380.96],["C",427.94,378.81,426.86,377.74,424.29,377.74],["C",421.06,378.17,417.2,380.53,412.26,385.68],["C",407.32,391.05,404.95,394.92,404.95,397.71],["C",405.17,399,405.81,400.07,406.67,400.93],["C",390.13,413.61,377.89,421.34,369.73,424.56],["C",368.23,426.28,367.8,427.35,367.8,428.43],["C",367.8,429.5,369.08,429.5,371.45,429.5],["C",381.97,424.99,395.07,415.97,410.75,402.65],["L",411.61,402.65],["C",413.98,402.65,416.34,402.44,419.78,402.01],["C",423.43,401.36,426.43,400.93,429.23,400.93],["C",425.57,405.23,421.92,409.1,418.27,412.96],["C",414.19,417.69,412.26,421.55,412.26,424.13],["C",412.47,427.35,413.76,430.36,416.12,432.72],["C",418.7,435.09,421.49,436.37,424.5,436.37],["C",436.1,436.37,449.63,431.22,464.88,420.91],["C",471.11,416.83,481.85,408.24,496.67,395.99],["C",497.53,395.13,497.53,394.49,497.53,393.63]]},{"line":0,"glyph":"a","segs":[["M",586.02,393.85],["C",586.02,393.2,585.81,392.77,585.16,392.77],["C",584.74,392.77,584.31,392.77,583.88,393.2],["C",568.2,404.8,558.75,411.67,555.09,414.04],["C",540.7,423.92,530.39,428.64,524.16,428.64],["C",518.58,428.43,516.22,425.63,516.22,420.48],["C",516.22,418.76,517.29,415.75,519.65,411.67],["C",522.23,407.16,523.3,404.37,523.3,403.3],["C",523.3,401.79,522.45,401.15,520.51,401.15],["C",518.58,400.93,516.22,402.44,513.21,406.09],["C",508.7,411.03,505.69,414.04,503.54,415.54],["C",494.74,421.55,486.58,424.35,479.27,424.35],["C",476.91,424.13,476.05,422.63,476.05,419.62],["C",476.05,414.68,479.7,409.31,487.01,403.3],["C",494.09,397.07,500.75,393.85,506.34,393.85],["C",508.91,394.06,510.63,395.13,511.49,397.28],["C",512.57,399.43,512.78,400.5,512.78,400.5],["C",514.93,400.5,516.43,400.07,518.36,398.57],["C",520.3,397.07,520.94,394.92,520.94,392.34],["C",520.73,389.55,518.36,388.48,512.78,388.48],["C",503.97,388.48,493.66,393.2,481.85,402.01],["C",470.04,411.24,464.45,418.98,464.45,425.21],["C",464.45,427.57,465.74,429.29,468.1,430.36],["C",470.68,431.86,473.04,432.51,476.05,432.51],["C",479.92,432.51,485.07,431,491.52,427.57],["C",497.74,424.35,502.68,421.34,506.34,418.33],["C",506.77,430.15,510.63,435.73,518.58,435.73],["C",528.03,435.73,539.63,430.57,554.23,420.91],["C",560.25,416.83,570.56,408.67,585.16,396.21],["C",586.02,395.56,586.02,394.92,586.02,393.85]]},{"line":0,"glyph":"k","segs":[["M",696.21,395.13],["C",696.21,394.06,695.78,393.63,695.35,393.63],["C",694.71,393.63,694.49,393.63,693.85,394.06],["C",666.79,414.68,648.1,424.35,637.36,424.35],["C",628.12,424.35,613.52,420.48,593.97,412.75],["C",596.98,409.95,601.06,407.16,607.07,404.59],["C",615.88,400.07,624.9,397.93,634.14,397.93],["C",635.43,398.36,637.36,398.36,639.94,399],["C",642.73,399.43,644.45,399.64,645.74,399.64],["C",648.74,399.43,650.03,397.93,650.03,395.13],["C",649.82,391.48,647.45,389.55,642.08,389.55],["C",632.2,389.55,617.81,394.49,598.7,404.59],["C",588.39,409.95,578.51,415.32,568.63,420.48],["C",569.27,419.62,587.74,396.42,623.83,350.89],["C",659.05,306.64,676.67,283.23,676.67,280.01],["L",668.72,280.01],["C",665.5,282.37,661.85,284.3,657.34,286.02],["C",654.33,287.31,652.82,288.6,652.82,289.24],["C",652.82,291.6,653.04,292.68,653.68,293.32],["C",656.26,295.04,658.41,295.69,659.91,295.69],["C",656.26,303.63,635,331.56,595.9,379.88],["C",570.56,411.03,553.16,431.65,543.71,442.17],["L",547.58,443.25],["C",553.16,438.95,558.53,435.3,563.9,431.65],["C",572.92,425.21,580.22,422.2,586.24,422.2],["C",587.53,422.41,593.54,423.92,604.07,427.57],["C",615.02,431,622.75,432.51,627.91,432.51],["C",645.09,432.29,667.43,420.69,695.35,397.28],["C",696.21,396.64,696.21,395.99,696.21,395.13]]},{"line":0,"glyph":"a","segs":[["M",784.49,393.85],["C",784.49,393.2,784.28,392.77,783.63,392.77],["C",783.2,392.77,782.77,392.77,782.34,393.2],["C",766.66,404.8,757.21,411.67,753.56,414.04],["C",739.17,423.92,728.86,428.64,722.63,428.64],["C",717.05,428.43,714.68,425.63,714.68,420.48],["C",714.68,418.76,715.76,415.75,718.12,411.67],["C",720.7,407.16,721.77,404.37,721.77,403.3],["C",721.77,401.79,720.91,401.15,718.98,401.15],["C",717.05,400.93,714.68,402.44,711.68,406.09],["C",707.17,411.03,704.16,414.04,702.01,415.54],["C",693.21,421.55,685.04,424.35,677.74,424.35],["C",675.38,424.13,674.52,422.63,674.52,419.62],["C",674.52,414.68,678.17,409.31,685.47,403.3],["C",692.56,397.07,699.22,393.85,704.8,393.85],["C",707.38,394.06,709.1,395.13,709.96,397.28],["C",711.03,399.43,711.25,400.5,711.25,400.5],["C",713.4,400.5,714.9,400.07,716.83,398.57],["C",718.77,397.07,719.41,394.92,719.41,392.34],["C",719.2,389.55,716.83,388.48,711.25,388.48],["C",702.44,388.48,692.13,393.2,680.32,402.01],["C",668.5,411.24,662.92,418.98,662.92,425.21],["C",662.92,427.57,664.21,429.29,666.57,430.36],["C",669.15,431.86,671.51,432.51,674.52,432.51],["C",678.38,432.51,683.54,431,689.98,427.57],["C",696.21,424.35,701.15,421.34,704.8,418.33],["C",705.23,430.15,709.1,435.73,717.05,435.73],["C",726.5,435.73,738.1,430.57,752.7,420.91],["C",758.72,416.83,769.03,408.67,783.63,396.21],["C",784.49,395.56,784.49,394.92,784.49,393.85]]},{"line":0,"glyph":"t","segs":[["M",891.89,347.02],["L",834.75,344.44],["L",853.65,327.9],["C",854.08,327.05,854.08,326.4,853.65,325.54],["C",853.01,324.68,852.37,324.04,851.51,324.04],["C",848.71,324.25,847.21,324.9,846.14,325.54],["L",826.81,344.44],["L",744.11,344.44],["C",741.32,344.66,739.82,345.09,739.6,346.38],["C",739.17,348.74,739.82,350.24,741.75,350.24],["L",819.29,351.96],["C",808.76,363.34,798.45,374.3,787.93,385.04],["C",773.32,401.58,766.23,414.04,766.23,422.41],["C",766.23,426.28,767.31,429.29,769.67,432.08],["C",772.03,434.87,774.61,435.94,778.05,435.94],["C",787.71,435.73,799.53,430.79,813.7,421.12],["C",819.93,416.83,830.03,408.67,844.85,396.64],["C",845.49,395.78,845.71,395.13,845.71,394.28],["C",845.49,393.2,845.49,392.77,844.85,392.77],["C",844.42,392.77,843.77,392.77,843.56,393.2],["C",834.11,400.5,825.09,407.16,816.07,413.82],["C",802.32,423.06,791.58,427.57,783.85,427.57],["C",777.83,427.57,774.61,425.42,774.61,420.69],["C",774.61,413.82,781.91,401.79,796.31,385.25],["C",798.02,383.54,808.33,372.58,827.66,351.96],["L",872.77,351.96],["C",879.86,351.96,883.3,351.96,883.3,351.96],["C",888.88,351.53,891.89,349.81,891.89,347.02]]},{"line":1,"glyph":"Q","segs":[["M",520.27,700.78],["C",520.27,699.92,519.42,699.71,517.49,699.71],["C",515.56,699.92,511.93,700.78,506.58,702.92],["C",501.01,705.27,495.88,706.34,490.74,706.34],["C",483.68,705.91,467.2,702.06,440.66,693.93],["C",414.98,685.8,393.58,678.09,376.68,671.03],["C",385.24,662.47,393.8,654.34,402.36,645.78],["C",412.2,635.72,419.48,626.52,424.19,618.17],["C",430.39,607.47,433.39,596.56,433.39,585],["C",433.39,573.02,429.75,563.82,422.9,557.18],["C",415.84,550.33,406.64,546.7,395.08,546.7],["C",368.33,546.91,345.22,556.75,325.74,577.08],["C",319.75,583.93,315.9,589.07,313.76,592.28],["C",315.26,593.56,316.33,593.78,317.4,592.92],["C",324.03,585.43,327.67,581.36,328.95,580.29],["C",346.07,564.03,365.55,556.11,387.59,556.11],["C",398.08,556.33,406.21,559.54,412.63,565.53],["C",419.05,571.52,422.26,579.44,422.26,589.5],["C",421.83,603.41,418.19,616.03,410.92,627.59],["C",403.43,639.36,390.16,652.84,371.11,668.68],["C",330.67,652.84,301.99,643,284.87,638.72],["C",273.31,635.72,261.33,634.44,248.49,634.44],["C",231.58,634.44,215.75,639.79,201.41,650.49],["C",185.79,661.61,178.08,674.03,178.08,687.94],["C",178.51,699.92,184.08,710.41,195.85,719.39],["C",207.83,728.6,221.31,733.3,236.51,733.3],["C",249.99,733.09,267.54,729.45,289.36,722.6],["C",320.18,712.33,346.07,698.42,367.9,679.8],["C",424.19,702.7,462.71,714.04,483.68,714.04],["C",490.31,713.83,498.23,712.12,507.43,708.27],["C",515.99,704.41,520.27,702.06,520.27,700.78]]},{"line":1,"glyph":"Q","segs":[["M",362.77,677.66],["C",352.07,687.29,336.87,696.92,317.4,706.55],["C",291.72,719.82,268.39,726.03,247.63,726.03],["C",230.09,726.03,215.53,721.96,204.62,713.62],["C",193.49,705.06,187.93,694.36,187.93,681.52],["C",188.14,670.39,193.06,661.19,203.34,653.91],["C",213.82,645.99,226.02,642.35,240.36,642.35],["C",253.2,642.78,267.11,644.71,282.3,648.77],["C",291.93,651.98,305.41,656.48,322.96,663.11],["C",341.37,670.39,354.42,675.31,362.77,677.66]]},{"line":1,"glyph":"u","segs":[["M",548.95,640],["C",548.73,638.93,548.52,638.72,547.88,638.72],["C",547.45,638.72,547.24,638.72,546.59,638.93],["C",531.4,650.27,522.2,657.12,518.35,659.9],["C",504.65,669.1,494.81,673.6,488.81,673.6],["C",486.67,673.38,484.75,672.31,483.04,669.53],["C",480.9,666.96,480.04,663.97,480.04,660.97],["C",480.04,657.55,482.82,653.27,487.74,648.56],["C",493.52,643.21,495.88,640.21,495.88,638.72],["C",495.66,637,494.81,636.36,493.09,636.36],["C",490.74,636.36,487.1,639.57,481.97,646.21],["C",475.55,654.77,470.84,660.12,467.84,662.26],["C",464.63,664.61,460.78,666.96,455.64,669.32],["C",451.15,671.46,448.37,672.31,447.3,672.31],["C",444.73,671.89,443.45,669.53,443.45,665.04],["C",443.66,660.12,447.08,654.77,453.93,648.77],["C",457.78,645.99,461.64,643.21,465.27,640.86],["C",465.7,638.72,465.49,637.86,463.99,637.86],["C",451.15,646.21,443.02,652.2,438.74,656.26],["C",434.46,660.97,432.32,665.68,432.32,670.6],["C",432.53,673.38,433.6,675.52,435.53,677.24],["C",437.45,679.38,439.59,680.23,441.73,680.23],["C",444.3,680.02,448.37,678.73,453.93,676.38],["C",461.21,672.96,466.56,669.32,470.41,665.04],["C",471.69,676.38,475.55,681.73,482.39,681.73],["C",494.81,681.73,516.63,668.68,547.88,642.35],["C",548.73,641.5,548.95,640.86,548.95,640]]},{"line":1,"glyph":"r","segs":[["M",627.27,639.57],["C",627.27,638.5,627.06,638.5,626.42,638.5],["C",625.99,638.5,625.35,638.5,625.13,638.5],["C",608.87,651.13,599.02,658.19,595.39,660.54],["C",579.55,670.82,567.57,675.74,559.43,675.74],["C",556.87,675.31,555.15,674.67,553.44,673.17],["C",551.94,671.46,551.09,669.53,551.09,667.61],["C",551.52,664.18,554.3,660.12,560.29,654.55],["C",566.71,648.77,569.49,644.49,569.49,641.07],["C",569.49,638.07,567.35,636.58,563.07,636.58],["C",561.15,636.79,557.08,637.43,551.09,638.72],["C",556.01,634.22,558.36,630.37,558.36,626.95],["C",557.94,624.81,556.87,623.74,554.3,623.74],["C",551.09,624.16,547.24,626.52,542.31,631.65],["C",537.39,637,535.04,640.86,535.04,643.64],["C",535.25,644.92,535.89,645.99,536.75,646.85],["C",520.27,659.47,508.07,667.18,499.94,670.39],["C",498.44,672.1,498.02,673.17,498.02,674.24],["C",498.02,675.31,499.3,675.31,501.65,675.31],["C",512.14,670.82,525.19,661.83,540.82,648.56],["L",541.67,648.56],["C",544.03,648.56,546.38,648.35,549.8,647.92],["C",553.44,647.28,556.44,646.85,559.22,646.85],["C",555.58,651.13,551.94,654.98,548.31,658.83],["C",544.24,663.54,542.31,667.39,542.31,669.96],["C",542.53,673.17,543.81,676.17,546.17,678.52],["C",548.73,680.87,551.52,682.16,554.51,682.16],["C",566.07,682.16,579.55,677.02,594.74,666.75],["C",600.95,662.68,611.65,654.12,626.42,641.93],["C",627.27,641.07,627.27,640.43,627.27,639.57]]},{"line":1,"glyph":"t","segs":[["M",734.49,593.13],["L",677.56,590.57],["L",696.4,574.09],["C",696.82,573.23,696.82,572.59,696.4,571.73],["C",695.75,570.88,695.11,570.24,694.26,570.24],["C",691.47,570.45,689.98,571.09,688.91,571.73],["L",669.65,590.57],["L",587.25,590.57],["C",584.47,590.78,582.97,591.21,582.76,592.49],["C",582.33,594.85,582.97,596.34,584.9,596.34],["L",662.16,598.06],["C",651.67,609.4,641.4,620.31,630.91,631.01],["C",616.36,647.49,609.3,659.9,609.3,668.25],["C",609.3,672.1,610.37,675.1,612.72,677.88],["C",615.07,680.66,617.64,681.73,621.07,681.73],["C",630.7,681.52,642.47,676.59,656.59,666.96],["C",662.8,662.68,672.86,654.55,687.62,642.57],["C",688.26,641.71,688.48,641.07,688.48,640.21],["C",688.26,639.14,688.26,638.72,687.62,638.72],["C",687.19,638.72,686.55,638.72,686.34,639.14],["C",676.92,646.42,667.93,653.05,658.95,659.69],["C",645.25,668.89,634.55,673.38,626.84,673.38],["C",620.85,673.38,617.64,671.24,617.64,666.54],["C",617.64,659.69,624.92,647.7,639.26,631.23],["C",640.97,629.51,651.24,618.6,670.5,598.06],["L",715.44,598.06],["C",722.5,598.06,725.93,598.06,725.93,598.06],["C",731.49,597.63,734.49,595.92,734.49,593.13]]},{"line":1,"glyph":"a","segs":[["M",776.65,639.79],["C",776.65,639.14,776.43,638.72,775.79,638.72],["C",775.36,638.72,774.93,638.72,774.51,639.14],["C",758.88,650.7,749.47,657.55,745.83,659.9],["C",731.49,669.75,721.22,674.45,715.01,674.45],["C",709.45,674.24,707.1,671.46,707.1,666.32],["C",707.1,664.61,708.17,661.61,710.52,657.55],["C",713.09,653.05,714.16,650.27,714.16,649.2],["C",714.16,647.7,713.3,647.06,711.38,647.06],["C",709.45,646.85,707.1,648.35,704.1,651.98],["C",699.61,656.91,696.61,659.9,694.47,661.4],["C",685.7,667.39,677.56,670.17,670.29,670.17],["C",667.93,669.96,667.08,668.46,667.08,665.47],["C",667.08,660.54,670.72,655.19,677.99,649.2],["C",685.05,643,691.69,639.79,697.25,639.79],["C",699.82,640,701.53,641.07,702.39,643.21],["C",703.46,645.35,703.67,646.42,703.67,646.42],["C",705.81,646.42,707.31,645.99,709.24,644.49],["C",711.16,643,711.8,640.86,711.8,638.29],["C",711.59,635.51,709.24,634.44,703.67,634.44],["C",694.9,634.44,684.63,639.14,672.86,647.92],["C",661.09,657.12,655.52,664.82,655.52,671.03],["C",655.52,673.38,656.81,675.1,659.16,676.17],["C",661.73,677.66,664.08,678.31,667.08,678.31],["C",670.93,678.31,676.07,676.81,682.49,673.38],["C",688.69,670.17,693.61,667.18,697.25,664.18],["C",697.68,675.95,701.53,681.52,709.45,681.52],["C",718.87,681.52,730.42,676.38,744.97,666.75],["C",750.97,662.68,761.24,654.55,775.79,642.14],["C",776.65,641.5,776.65,640.86,776.65,639.79]]},{"line":1,"glyph":"s","segs":[["M",841.92,640],["C",841.7,638.93,841.49,638.72,841.06,638.72],["C",840.63,638.72,840.2,638.72,839.56,638.93],["C",826.51,648.77,817.09,655.62,810.67,659.26],["C",796.12,668.46,784.56,672.96,775.79,672.96],["C",779.43,670.82,783.28,667.18,787.35,661.61],["C",791.84,655.62,793.98,650.7,793.98,646.42],["C",793.98,640,790.34,636.79,783.28,636.79],["C",778.79,637,774.51,638.72,770.44,641.93],["C",770.23,642.35,770.23,642.35,770.23,642.57],["C",755.25,654.55,740.91,663.75,727.64,670.39],["C",726.36,672.31,725.5,673.38,725.5,674.24],["C",725.71,675.31,727,675.31,729.35,675.31],["C",733.63,673.6,738.13,671.24,742.83,668.46],["C",742.41,669.32,742.41,669.96,742.41,670.82],["C",746.26,674.67,748.83,677.02,750.11,677.66],["C",753.53,680.02,757.6,680.87,762.74,680.87],["C",779.64,680.66,795.69,675.95,810.67,666.32],["C",814.31,663.97,824.37,656.05,841.06,642.35],["C",841.7,641.5,841.92,640.64,841.92,640]]},{"line":1,"glyph":"s","segs":[["M",783.71,649.2],["C",783.28,653.91,781.35,658.4,777.07,663.11],["C",772.15,669.1,766.37,671.67,760.38,671.67],["C",757.17,671.46,753.11,669.96,747.97,666.75],["C",747.11,666.32,746.47,666.32,746.04,666.32],["C",753.96,660.76,763.38,653.48,774.08,644.28],["C",774.93,643.85,776.43,643.85,778.14,643.85],["C",781.78,643.85,783.71,645.56,783.71,649.2]]}]};

  const SKETCH = [0.015, 0.34];  // the pencil's contours, in proportion to their length
  const LEAVE = [0.34, 0.41];    // the pencil lifts off the sheet and goes
  const INTO = [0.36, 0.47];     // the window opens round the sheet; the sheet becomes the artboard
  const TILE = [0.47, 0.53];     // the Rounded Rectangle tool
  const PATHS = [0.53, 0.76];    // the Pen tool's contours, in proportion to their length
  const FILL = [0.76, 0.85];     // the sketch and the construction lines go as the fills arrive
  const SWAP = 0.95;             // the real file takes over here
  const STEPS = [
    { until: INTO[0], n: '01', key: 'sx.ai.step1', en: 'Sketch on paper' },
    { until: TILE[0], n: '02', key: 'sx.ai.step2', en: 'Into Illustrator' },
    { until: PATHS[0], n: '03', key: 'sx.ai.step3', en: 'Rounded rectangle' },
    { until: FILL[0], n: '04', key: 'sx.ai.step4', en: 'Pen tool · anchors' },
    { until: SWAP, n: '05', key: 'sx.ai.step5', en: 'Fill' },
    { until: 2, n: '06', key: 'sx.ai.saved', en: 'Saved' }
  ];
  const TOOLS = {
    pencil: { key: 'sx.ai.t.pencil', en: 'Pencil', keycap: ' (N)' },
    rect: { key: 'sx.ai.t.rect', en: 'Rounded Rectangle', keycap: '' },
    pen: { key: 'sx.ai.t.pen', en: 'Pen', keycap: ' (P)' },
    select: { key: 'sx.ai.t.select', en: 'Selection', keycap: ' (V)' }
  };

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const seg = (p, a, b) => clamp((p - a) / (b - a), 0, 1);
  const ease = (t) => t * t * (3 - 2 * t);
  const sq = (x, y, s) => 'M' + (x - s).toFixed(1) + ' ' + (y - s).toFixed(1)
    + 'h' + (2 * s).toFixed(1) + 'v' + (2 * s).toFixed(1) + 'h' + (-2 * s).toFixed(1) + 'Z';

  function make(tag, attrs, parent) {
    const el = document.createElementNS(NS, tag);
    Object.keys(attrs).forEach((k) => el.setAttribute(k, String(attrs[k])));
    if (parent) parent.appendChild(el);
    return el;
  }

  /* A path as a fine polyline with its running length, so the pencil and the pen ride
     exactly on the stroke being drawn without asking the browser for path lengths. */
  function trace() {
    const t = { xs: [], ys: [], lens: [], total: 0 };
    t.to = (x, y) => {
      const n = t.xs.length;
      if (n) t.total += Math.hypot(x - t.xs[n - 1], y - t.ys[n - 1]);
      t.xs.push(x);
      t.ys.push(y);
      t.lens.push(t.total);
    };
    return t;
  }
  function pointAt(t, at) {
    const goal = clamp(at, 0, 1) * t.total;
    let lo = 0;
    let hi = t.lens.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (t.lens[mid] < goal) lo = mid;
      else hi = mid;
    }
    const span = t.lens[hi] - t.lens[lo];
    const f = span > 0 ? clamp((goal - t.lens[lo]) / span, 0, 1) : 0;
    return [t.xs[lo] + (t.xs[hi] - t.xs[lo]) * f, t.ys[lo] + (t.ys[hi] - t.ys[lo]) * f];
  }
  function traceContour(segs) {
    const t = trace();
    const ends = [0];
    let x = segs[0][1];
    let y = segs[0][2];
    t.to(x, y);
    for (let i = 1; i < segs.length; i += 1) {
      const s = segs[i];
      if (s[0] === 'C') {
        for (let k = 1; k <= 24; k += 1) {
          const u = k / 24;
          const v = 1 - u;
          const a = v * v * v;
          const b = 3 * v * v * u;
          const c = 3 * v * u * u;
          const d = u * u * u;
          t.to(a * x + b * s[1] + c * s[3] + d * s[5], a * y + b * s[2] + c * s[4] + d * s[6]);
        }
        x = s[5];
        y = s[6];
      } else {
        x = s[1];
        y = s[2];
        t.to(x, y);
      }
      ends.push(t.total);
    }
    if (Math.hypot(segs[0][1] - x, segs[0][2] - y) > 0.01) t.to(segs[0][1], segs[0][2]);
    t.ends = ends;
    return t;
  }
  /* The rounded tile as the Rounded Rectangle tool draws it: clockwise from the top edge,
     with the eight anchors where each straight side meets its corner. */
  function traceTile(tile) {
    const { x, y, w, h, r } = tile;
    const t = trace();
    const marks = [];
    const anchor = () => marks.push({ x: t.xs[t.xs.length - 1], y: t.ys[t.ys.length - 1], len: t.total });
    const arc = (cx, cy, from) => {
      for (let k = 1; k <= 12; k += 1) {
        const a = from + (Math.PI / 2) * (k / 12);
        t.to(cx + r * Math.cos(a), cy + r * Math.sin(a));
      }
    };
    t.to(x + r, y); anchor();
    t.to(x + w - r, y); anchor();
    arc(x + w - r, y + r, -Math.PI / 2); anchor();
    t.to(x + w, y + h - r); anchor();
    arc(x + w - r, y + h - r, 0); anchor();
    t.to(x + r, y + h); anchor();
    arc(x + r, y + h - r, Math.PI / 2); anchor();
    t.to(x, y + r); anchor();
    arc(x + r, y + r, Math.PI);
    marks.forEach((m) => { m.at = t.total > 0 ? m.len / t.total : 0; });
    t.marks = marks;
    return t;
  }

  const segD = (s) => (s[0] === 'M' ? 'M' + s[1] + ' ' + s[2]
    : s[0] === 'L' ? 'L' + s[1] + ' ' + s[2] : 'C' + s.slice(1).join(' '));

  let uid = 0;

  S.define('ai-build', function aiBuild(sheet, ctx) {
    const stage = ctx.stage || sheet.querySelector('.sx-ai-stage');
    const desk = stage ? stage.querySelector('.sx-ai-desk') : null;
    const win = desk ? desk.querySelector('.sx-ai-win') : null;
    const board = desk ? desk.querySelector('.sx-ai-sheet') : null;
    const canvas = win ? win.querySelector('.sx-ai-canvas') : null;
    if (!stage || !desk || !win || !board || !canvas) return null;

    const logo = board.querySelector('.sx-ai-logo');
    const ruling = board.querySelector('.sx-ai-ruling');
    const pencil = board.querySelector('.sx-ai-pencil');
    const toast = desk.querySelector('.sx-ai-toast');
    const cue = stage.querySelector('.sx-ai-cue');
    const words = stage.querySelector('.sx-ai-top');
    const stepHost = stage.querySelector('.sx-ai-step');
    const toolHost = win.querySelector('.sx-ai-tool');
    const tools = {};
    win.querySelectorAll('[data-ai-tool]').forEach((el) => { tools[el.getAttribute('data-ai-tool')] = el; });
    const layers = {};
    win.querySelectorAll('[data-ai-layer]').forEach((el) => { layers[el.getAttribute('data-ai-layer')] = el; });
    const template = win.querySelector('[data-ai-template]');
    const fillMarks = Array.from(win.querySelectorAll('[data-ai-fill]'));
    const swatch = win.querySelector('[data-ai-swatch]');

    /* The markup's own classes are the resting look; reset() puts them back. */
    const restClass = new Map();
    Object.keys(tools).map((k) => tools[k]).concat(Object.keys(layers).map((k) => layers[k]), fillMarks, [template, swatch])
      .forEach((el) => { if (el) restClass.set(el, el.getAttribute('class') || ''); });

    /* Live captions: their own text nodes, beside the translated resting ones. */
    const liveText = (host, cls) => {
      if (!host) return null;
      const span = document.createElement('span');
      span.className = 'paper-decor ' + cls;
      span.setAttribute('aria-hidden', 'true');
      const text = document.createTextNode('');
      span.appendChild(text);
      host.appendChild(span);
      return { span, text };
    };
    const stepLive = liveText(stepHost, 'sx-ai-step-live');
    const toolLive = liveText(toolHost, 'sx-ai-tool-live');

    /* ---- the drawing, built once: sketch, fills, paths, anchors, handles, box. The
       construction lines are the sheet's own (the markup's .sx-ai-ruling). ---- */
    uid += 1;
    const art = make('svg', { class: 'sx-ai-art paper-decor', viewBox: '0 0 1000 1000', 'aria-hidden': 'true', focusable: 'false' });
    const defs = make('defs', {}, art);
    const roughId = 'sxAiRough' + uid;
    const rough = make('filter', { id: roughId, filterUnits: 'userSpaceOnUse', x: 96, y: 252, width: 808, height: 494 }, defs);
    make('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.9', numOctaves: '2', seed: '7', result: 'n' }, rough);
    make('feDisplacementMap', { in: 'SourceGraphic', in2: 'n', scale: '2.2' }, rough);
    const gSketch = make('g', { class: 'sx-ai-sketch', filter: 'url(#' + roughId + ')' }, art);
    const gFill = make('g', { class: 'sx-ai-fills' }, art);
    const gVector = make('g', { class: 'sx-ai-paths' }, art);
    const gAnchors = make('g', { class: 'sx-ai-anchors' }, art);
    const gHandles = make('g', { class: 'sx-ai-handles' }, art);
    const gBox = make('g', { class: 'sx-ai-box' }, art);
    const hidden = { pathLength: 1, 'stroke-dasharray': '1 1', 'stroke-dashoffset': 1, visibility: 'hidden' };

    /* the tile, from the Rounded Rectangle tool */
    const T = LOGO.tile;
    const r = T.r;
    const tileD = 'M' + (T.x + r) + ' ' + T.y + 'H' + (T.x + T.w - r)
      + 'A' + r + ' ' + r + ' 0 0 1 ' + (T.x + T.w) + ' ' + (T.y + r) + 'V' + (T.y + T.h - r)
      + 'A' + r + ' ' + r + ' 0 0 1 ' + (T.x + T.w - r) + ' ' + (T.y + T.h) + 'H' + (T.x + r)
      + 'A' + r + ' ' + r + ' 0 0 1 ' + T.x + ' ' + (T.y + T.h - r) + 'V' + (T.y + r)
      + 'A' + r + ' ' + r + ' 0 0 1 ' + (T.x + r) + ' ' + T.y + 'Z';
    const tileFill = make('path', { d: tileD, fill: TILE_FILL, 'fill-opacity': 0 }, gFill);
    const tileLine = make('path', Object.assign({ d: tileD }, hidden), gVector);
    const tileTrace = traceTile(T);
    const tileMarks = make('path', { d: '' }, gAnchors);

    /* the letters: one outline per contour, one fill per word (the font's own winding
       keeps every counter open) */
    const contours = LOGO.contours.map((c, index) => {
      const d = c.segs.map(segD).join('') + 'Z';
      const t = traceContour(c.segs);
      const anchors = c.segs.map((s, i) => {
        const next = c.segs[i + 1];
        return {
          x: s[s.length - 2],
          y: s[s.length - 1],
          at: i === 0 ? 0 : (t.total > 0 ? t.ends[i] / t.total : 1),
          inH: s[0] === 'C' ? [s[3], s[4]] : null,
          outH: next && next[0] === 'C' ? [next[1], next[2]] : null
        };
      });
      return {
        index,
        line: c.line,
        d,
        t,
        anchors,
        sk: make('path', Object.assign({ d }, hidden), gSketch),
        v: make('path', Object.assign({ d }, hidden), gVector),
        marks: make('path', { d: '' }, gAnchors),
        n: -1,
        s0: 0, s1: 0, v0: 0, v1: 0
      };
    });
    const lineFill = [0, 1].map((line) => make('path', {
      d: contours.filter((c) => c.line === line).map((c) => c.d).join(''),
      fill: LETTER_FILL,
      'fill-opacity': 0
    }, gFill));
    const handle = {
      a: make('line', { opacity: 0 }, gHandles),
      b: make('line', { opacity: 0 }, gHandles),
      ka: make('circle', { r: 3, opacity: 0 }, gHandles),
      kb: make('circle', { r: 3, opacity: 0 }, gHandles)
    };
    make('rect', { class: 'sx-ai-frame', x: T.x, y: T.y, width: T.w, height: T.h }, gBox);
    const BOX = [[T.x, T.y], [T.x + T.w / 2, T.y], [T.x + T.w, T.y], [T.x + T.w, T.y + T.h / 2],
      [T.x + T.w, T.y + T.h], [T.x + T.w / 2, T.y + T.h], [T.x, T.y + T.h], [T.x, T.y + T.h / 2]];
    const boxHandles = BOX.map(() => make('rect', { class: 'sx-ai-grip' }, gBox));

    /* the Pen tool's pointer (in the window); the pencil is the sheet's own */
    const pen = make('svg', { class: 'sx-ai-pen paper-decor', viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' });
    make('path', { d: 'M2 2 6.6 18.6 10.2 14.8 14.6 21.6 17.2 19.8 12.8 13 17.8 11.8z' }, pen);
    /* under the pencil, which stays the top of the sheet */
    board.insertBefore(art, pencil || null);
    board.insertBefore(pen, pencil || null);

    /* the pencil draws Barakat then Qurtas, and so does the Pen tool, each contour in
       proportion to its length */
    const lengths = contours.reduce((sum, c) => sum + c.t.total, 0) || 1;
    let run = 0;
    contours.forEach((c) => {
      c.s0 = SKETCH[0] + (run / lengths) * (SKETCH[1] - SKETCH[0]);
      c.v0 = PATHS[0] + (run / lengths) * (PATHS[1] - PATHS[0]);
      run += c.t.total;
      c.s1 = SKETCH[0] + (run / lengths) * (SKETCH[1] - SKETCH[0]);
      c.v1 = PATHS[0] + (run / lengths) * (PATHS[1] - PATHS[0]);
    });
    const wordDone = [0, 1].map((line) => contours.filter((c) => c.line === line)
      .reduce((most, c) => Math.max(most, c.v1), 0));
    const firstPoint = [LOGO.contours[0].segs[0][1], LOGO.contours[0].segs[0][2]];

    /* ---- change-detected writes ---- */
    const memo = new Map();
    const box = (el) => {
      let m = memo.get(el);
      if (!m) { m = {}; memo.set(el, m); }
      return m;
    };
    const put = (el, prop, value) => {
      if (!el) return;
      const m = box(el);
      if (m['s' + prop] === value) return;
      m['s' + prop] = value;
      el.style.setProperty(prop, value);
    };
    const attr = (el, name, value) => {
      const m = box(el);
      if (m['a' + name] === value) return;
      m['a' + name] = value;
      el.setAttribute(name, value);
    };
    const flag = (el, cls, on) => {
      if (!el) return;
      const m = box(el);
      const v = on ? 1 : 0;
      if (m['c' + cls] === v) return;
      m['c' + cls] = v;
      el.classList.toggle(cls, on);
    };
    /* a stroke drawn from its start to t of its length (pathLength = 1); hidden at 0, so a
       round cap never leaves a dot where a stroke has not begun */
    const draw = (el, t) => {
      if (t <= 0) { attr(el, 'visibility', 'hidden'); return; }
      attr(el, 'visibility', 'visible');
      if (t >= 1) {
        attr(el, 'stroke-dasharray', 'none');
        attr(el, 'stroke-dashoffset', '0');
        return;
      }
      attr(el, 'stroke-dasharray', '1 1');
      attr(el, 'stroke-dashoffset', (1 - t).toFixed(4));
    };

    let geo = null;
    let live = false;
    let lastStep = null;
    let lastTool = null;
    let tileN = -1;

    /* an element's box inside the desk; offsets ignore the transforms written below */
    function boxIn(el) {
      let x = 0;
      let y = 0;
      let node = el;
      while (node && node !== desk) {
        x += node.offsetLeft;
        y += node.offsetTop;
        node = node.offsetParent;
      }
      return node === desk ? { x, y, w: el.offsetWidth, h: el.offsetHeight } : null;
    }

    function measure(g) {
      geo = null;
      memo.clear();
      lastStep = null;
      lastTool = null;
      tileN = -1;
      contours.forEach((c) => { c.n = -1; });
      const W = desk.clientWidth;
      const H = desk.clientHeight;
      const b = boxIn(board);
      const w = boxIn(win);
      const c = boxIn(canvas);
      if (!(W > 0 && H > 0) || !b || !w || !c || !(b.w > 0 && c.w > 0 && c.h > 0)) return;
      const phone = Boolean(g && g.phone);
      /* Beside the words (a window much wider than tall) the sheet fills its column, and the
         drawing keeps its own square in the sheet's middle, as the ruling and the logo do.
         Everywhere else the sheet is that square. */
      const wide = Boolean(g && g.wide);
      const side = wide ? Math.min(b.w, b.h) : b.w;
      const tall = wide ? b.h : b.w;
      /* on the desk the sheet lies large (the card's own layout); in the window it is the
         artboard: centred on the pasteboard with air round it, and lifted (or made smaller)
         only as far as it takes to keep the "Saved" note on the pasteboard under it
         (size is the artboard's height: its side, where the sheet is square) */
      let size = Math.max(40, Math.min(c.w * (wide ? 0.9 * b.h / b.w : phone ? 0.86 : 0.8), c.h * 0.86));
      let cy = c.y + c.h / 2;
      const note = toast ? boxIn(toast) : null;
      if (note && note.h > 0) {
        const floor = note.y - 10;
        if (cy + size / 2 > floor) {
          const top = Math.max(c.y + 8, floor - size);
          size = Math.max(40, Math.min(size, floor - top));
          cy = top + size / 2;
        }
      }
      const s1 = size / tall;
      const inked = side * s1;      // the drawing's side on the artboard
      const u0 = 1000 / side;       // drawing units per px while the sheet lies on the desk
      const u1 = 1000 / inked;      // and once it is the artboard
      /* An anchor's half side, in px: 2.4 on a large artboard (every anchor, as the catalogue
         draws them), smaller with a smaller artboard (a short window, 1280 x 720), 1 on a
         phone, where the letters are half as big; there the squares would run into a chain. */
      const half = phone ? 1 : clamp(inked * 0.0052, wide ? 1 : 1.2, 2.4);
      /* a phone's artboard, held upright or on its side: the finer strokes */
      const fine = phone || (wide && inked < 260);
      const crowded = half < 2.2;
      const ox = wide ? (b.w - side) / 2 : 0;
      const oy = wide ? (b.h - side) / 2 : 0;
      /* The pencil leaves to the right, over the card's edge. Beside the words, right to left,
         his name stands there: it goes only as far that way as it stays clear of the name, and
         climbs for the rest of the same distance. */
      const beside = wide && words && words.offsetLeft > desk.offsetLeft
        ? words.offsetLeft - desk.offsetLeft : Infinity;
      const end = ox + pointAt(contours[contours.length - 1].t, 1)[0] / 1000 * side;
      const goX = clamp((beside - end) / side - 0.24, 0, 0.62);
      geo = {
        phone,
        /* the sheet's and the window's boxes in the desk (the window opens out of the sheet's
           current box, frame by frame) */
        b,
        w,
        /* beside the words the sheet lies over the whole window */
        covers: b.x <= w.x + 1 && b.y <= w.y + 1
          && b.x + b.w >= w.x + w.w - 1 && b.y + b.h >= w.y + w.h - 1,
        side,
        ox,
        oy,
        goX,
        goY: Math.sqrt(0.62 * 0.62 + 0.2 * 0.2 - goX * goX),
        s1,
        dx: (c.x + c.w / 2) - (b.x + b.w / 2),
        dy: cy - (b.y + b.h / 2),
        sq: half * u1,
        radius: phone ? 10 : 12
      };
      /* a small artboard draws an anchor only when it stands 2.5 squares clear of the last one
         drawn (a large one draws every anchor) */
      const gap = crowded ? 5 * half * u1 : 0;
      contours.forEach((ct) => {
        const keep = [];
        let lx = 0;
        let ly = 0;
        ct.anchors.forEach((a, i) => {
          if (!gap || !keep.length || Math.hypot(a.x - lx, a.y - ly) >= gap) {
            keep.push(i);
            lx = a.x;
            ly = a.y;
          }
        });
        ct.keep = keep;
      });
      /* strokes keep their screen width: the sketch is sized for the sheet on the desk (a
         little fuller on the wide window's larger one), the paths for the artboard in the
         window */
      gSketch.style.setProperty('stroke-width', ((wide ? clamp(side * 0.003, 1.5, 2.4) : 1.5) * u0).toFixed(3));
      gVector.style.setProperty('stroke-width', ((fine ? 0.9 : 1.1) * u1).toFixed(3));
      const knob = phone ? 1.8 : clamp(half * 1.17, 1.8, 2.8);
      gAnchors.style.setProperty('stroke-width', ((fine ? 0.5 : crowded ? 0.75 : 1) * u1).toFixed(3));
      gHandles.style.setProperty('stroke-width', ((fine ? 0.6 : crowded ? 0.8 : 1) * u1).toFixed(3));
      gBox.style.setProperty('stroke-width', u1.toFixed(3));
      handle.ka.setAttribute('r', (knob * u1).toFixed(2));
      handle.kb.setAttribute('r', (knob * u1).toFixed(2));
      const grip = 3.5 * u1;
      boxHandles.forEach((h, i) => {
        h.setAttribute('x', (BOX[i][0] - grip).toFixed(1));
        h.setAttribute('y', (BOX[i][1] - grip).toFixed(1));
        h.setAttribute('width', (2 * grip).toFixed(1));
        h.setAttribute('height', (2 * grip).toFixed(1));
      });
    }

    function goLive(on) {
      if (live === on) return;
      live = on;
      stage.classList.toggle('is-live', on);
      if (stepHost) stepHost.classList.toggle('is-live', on);
      if (toolHost) toolHost.classList.toggle('is-live', on);
    }

    function apply(p) {
      const side = geo.side;
      const local = (pt) => [geo.ox + pt[0] / 1000 * side, geo.oy + pt[1] / 1000 * side];

      /* 1 · the sketch; the pencil rides on the stroke being drawn */
      let tip = null;
      contours.forEach((c) => {
        const t = seg(p, c.s0, c.s1);
        draw(c.sk, t);
        if (t > 0 && t < 1) tip = pointAt(c.t, t);
      });

      /* 2 · into Illustrator: the window opens out from under the sheet's own edges while the
         sheet moves and becomes its artboard. The clip is the sheet's box at this very frame,
         let out toward the window's edges, so the chrome grows round it on every side and
         nothing shows beside it as a band; the window stays clear until the clip has begun.
         A sheet that covers the whole window needs no clip: the program stands still under it
         and is uncovered, so its menu is never cut by an edge that is still moving. */
      const t2 = ease(seg(p, INTO[0], INTO[1]));
      const scale = 1 + (geo.s1 - 1) * t2;
      put(board, 'transform', t2 <= 0 ? 'none'
        : 'translate(' + (geo.dx * t2).toFixed(1) + 'px,' + (geo.dy * t2).toFixed(1) + 'px) scale(' + scale.toFixed(4) + ')');
      if (t2 <= 0) {
        put(win, 'visibility', 'hidden');
      } else if (geo.covers) {
        put(win, 'visibility', 'visible');
        put(win, 'opacity', '1');
        put(win, 'clip-path', 'none');
      } else {
        const open = 1 - ease(seg(t2, 0, 0.82));
        put(win, 'visibility', 'visible');
        put(win, 'opacity', ease(seg(t2, 0.12, 0.4)).toFixed(3));
        if (open <= 0) {
          put(win, 'clip-path', 'none');
        } else {
          const B = geo.b;
          const Wn = geo.w;
          const cx = B.x + B.w / 2 + geo.dx * t2;
          const cy = B.y + B.h / 2 + geo.dy * t2;
          const hw = (B.w * scale) / 2;
          const hh = (B.h * scale) / 2;
          const insets = [
            cy - hh - Wn.y,
            Wn.x + Wn.w - (cx + hw),
            Wn.y + Wn.h - (cy + hh),
            cx - hw - Wn.x
          ];
          put(win, 'clip-path', 'inset(' + insets.map((v) => (Math.max(0, v) * open).toFixed(1) + 'px').join(' ')
            + ' round ' + geo.radius + 'px)');
        }
      }
      put(cue, 'opacity', (1 - seg(p, 0.008, 0.05)).toFixed(3));

      const leave = ease(seg(p, LEAVE[0], LEAVE[1]));
      if (!tip) tip = p < SKETCH[1] ? firstPoint : pointAt(contours[contours.length - 1].t, 1);
      const at = local(tip);
      const gone = leave >= 0.999;
      put(pencil, 'opacity', gone ? '0' : (1 - ease(seg(leave, 0.55, 1))).toFixed(3));
      if (!gone) {
        const px = at[0] + leave * side * geo.goX;
        const py = at[1] - leave * side * geo.goY;
        const hand = p > SKETCH[0] && p < SKETCH[1] ? Math.sin(p * 260) * 2.2 : 0;
        /* on a phone the sheet is the card's width: the pencil stands up as its point nears the
           right edge (31 deg to about 7), so the eraser never leaves the stage */
        const lean = geo.phone ? 31 - 24 * ease(seg(at[0] / side, 0.5, 0.92)) : 31;
        /* its size is the sheet's (CSS); the point lands on the stroke; 1 / scale keeps its
           size on screen while the sheet becomes the artboard */
        put(pencil, 'transform', 'translate(calc(' + px.toFixed(1) + 'px - 50%), calc(' + py.toFixed(1) + 'px - 100%)) rotate('
          + (lean + hand + leave * 14 * geo.goX / 0.62).toFixed(2) + 'deg) scale(' + (1 / scale).toFixed(4) + ')');
      }

      /* 3 · the tile, then the Pen tool through every contour */
      const tf = ease(seg(p, FILL[0], FILL[1]));
      const out = ease(seg(p, 0.91, 0.95));
      const fade = (1 - tf * 0.75) * (1 - out);
      const tileT = seg(p, TILE[0], TILE[1]);
      draw(tileLine, tileT);
      attr(tileLine, 'stroke-opacity', tileT > 0 ? fade.toFixed(3) : '0');
      let tileCount = 0;
      if (tileT > 0) {
        while (tileCount < tileTrace.marks.length && tileTrace.marks[tileCount].at <= tileT + 0.001) tileCount += 1;
      }
      if (tileCount !== tileN) {
        tileN = tileCount;
        attr(tileMarks, 'd', tileTrace.marks.slice(0, tileCount).map((m) => sq(m.x, m.y, geo.sq)).join(''));
      }
      attr(tileMarks, 'opacity', ((p < PATHS[0] || tf > 0 ? 1 : 0) * (1 - out)).toFixed(3));
      let penAt = null;
      let active = null;
      if (tileT > 0 && tileT < 1) penAt = pointAt(tileTrace, tileT);
      contours.forEach((c) => {
        const t = seg(p, c.v0, c.v1);
        draw(c.v, t);
        attr(c.v, 'stroke-opacity', t > 0 ? fade.toFixed(3) : '0');
        let count = 0;
        if (t > 0) {
          while (count < c.anchors.length && c.anchors[count].at <= t + 0.001) count += 1;
        }
        if (count !== c.n) {
          c.n = count;
          ctx.cue?.('click', { gap: .05 });   // the Pen tool sets a point: the mouse is heard
          let d = '';
          const keep = c.keep || [];
          for (let i = 0; i < keep.length && keep[i] < count; i += 1) {
            const a = c.anchors[keep[i]];
            d += sq(a.x, a.y, geo.sq);
          }
          attr(c.marks, 'd', d);
        }
        attr(c.marks, 'opacity', (1 - out).toFixed(3));
        if (t > 0 && t < 1) {
          penAt = pointAt(c.t, t);
          const an = c.anchors[Math.max(0, count - 1)];
          const nextAt = c.anchors[count] ? c.anchors[count].at : 1;
          active = { an, pull: ease(clamp((t - an.at) / Math.max(0.02, (nextAt - an.at) * 0.6), 0, 1)) };
        }
      });
      const pullOut = (line, knob, h, an, pull) => {
        if (!h) {
          attr(line, 'opacity', '0');
          attr(knob, 'opacity', '0');
          return;
        }
        const hx = (an.x + (h[0] - an.x) * pull).toFixed(1);
        const hy = (an.y + (h[1] - an.y) * pull).toFixed(1);
        attr(line, 'x1', String(an.x));
        attr(line, 'y1', String(an.y));
        attr(line, 'x2', hx);
        attr(line, 'y2', hy);
        attr(knob, 'cx', hx);
        attr(knob, 'cy', hy);
        attr(line, 'opacity', '1');
        attr(knob, 'opacity', '1');
      };
      if (active && (active.an.inH || active.an.outH)) {
        pullOut(handle.a, handle.ka, active.an.inH, active.an, active.pull);
        pullOut(handle.b, handle.kb, active.an.outH, active.an, active.pull);
      } else {
        [handle.a, handle.b, handle.ka, handle.kb].forEach((el) => attr(el, 'opacity', '0'));
      }
      if (penAt) {
        const pt = local(penAt);
        put(pen, 'opacity', '1');
        /* the pointer keeps its screen size on the scaled artboard */
        put(pen, 'transform', 'translate(' + pt[0].toFixed(1) + 'px,' + pt[1].toFixed(1) + 'px) scale('
          + (1 / scale).toFixed(4) + ') translate(-2px,-2px)');
      } else {
        put(pen, 'opacity', '0');
      }
      flag(layers.tile, 'is-off', tileT < 1);
      flag(layers.barakat, 'is-off', p < wordDone[0]);
      flag(layers.qurtas, 'is-off', p < wordDone[1]);

      /* 4 · fill the tile, then the letters; the template goes; select; let go; save */
      const tileIn = ease(seg(p, FILL[0], FILL[0] + 0.05));
      attr(tileFill, 'fill-opacity', tileIn.toFixed(3));
      lineFill.forEach((f, i) => attr(f, 'fill-opacity',
        ease(seg(p, FILL[0] + 0.04 + i * 0.025, FILL[0] + 0.08 + i * 0.025)).toFixed(3)));
      flag(art, 'is-filled', tileIn > 0.5);
      put(ruling, 'opacity', ((1 - t2 * 0.4) * (1 - tf)).toFixed(3));
      attr(gSketch, 'opacity', ((1 - t2 * 0.55) * (1 - tf)).toFixed(3));
      attr(gBox, 'opacity', (ease(seg(p, 0.85, 0.88)) * (1 - ease(seg(p, 0.91, 0.94)))).toFixed(3));
      flag(template, 'is-dim', tf > 0.5);
      const filled = tf > 0.4;
      fillMarks.forEach((el) => flag(el, 'is-empty', !filled));
      flag(swatch, 'is-on', filled);
      put(toast, 'opacity', ease(seg(p, 0.93, 0.97)).toFixed(3));

      /* 5 · the untouched file takes the reconstruction's place (opacity on the drawing's
         root hides every stroke in it, whatever its own visibility) */
      const swapped = p >= SWAP;
      put(logo, 'opacity', swapped ? '1' : '0');
      put(art, 'opacity', swapped ? '0' : '1');

      const tool = p < TILE[0] ? 'pencil' : p < PATHS[0] ? 'rect' : p < FILL[0] ? 'pen' : 'select';
      if (tool !== lastTool) {
        lastTool = tool;
        Object.keys(tools).forEach((k) => flag(tools[k], 'is-on', k === tool));
        if (toolLive) toolLive.text.data = ctx.t(TOOLS[tool].key, TOOLS[tool].en) + TOOLS[tool].keycap;
      }
      let step = STEPS[STEPS.length - 1];
      for (let i = 0; i < STEPS.length; i += 1) {
        if (p < STEPS[i].until) { step = STEPS[i]; break; }
      }
      if (step !== lastStep) {
        lastStep = step;
        /* on a small phone on its side a long step takes two lines: the middle dot ends the
           first, it never begins the second */
        if (stepLive) stepLive.text.data = step.n + ' — ' + ctx.t(step.key, step.en).replace(' ·', '\u00a0·');
      }
    }

    const offLanguage = ctx.onLanguage(() => {
      lastStep = null;
      lastTool = null;
      ctx.wake();
    });

    function reset() {
      goLive(false);
      memo.clear();
      lastStep = null;
      lastTool = null;
      [board, win, logo, toast, pencil, pen, art, ruling, cue].forEach((el) => { if (el) el.removeAttribute('style'); });
      art.classList.remove('is-filled');
      restClass.forEach((cls, el) => { el.setAttribute('class', cls); });
      contours.forEach((c) => { c.n = -1; });
      tileN = -1;
    }

    return {
      measure,
      render(state) {
        if (!geo || !state) return false;
        const p = clamp(Number(Number.isFinite(state.ps) ? state.ps : state.p) || 0, 0, 1);
        goLive(true);
        apply(p);
        return false;
      },
      reset,
      /* the card's one focusable thing is the page itself: it rests on its first screen */
      focusProgress() { return 0; },
      destroy() {
        reset();
        if (typeof offLanguage === 'function') offLanguage();
        [art, pen, stepLive && stepLive.span, toolLive && toolLive.span].forEach((el) => {
          if (el && el.parentNode) el.parentNode.removeChild(el);
        });
      }
    };
  });

  /* ---- His name on the first screen is written by hand, again and again, in the brand's own
     handwriting (owner, 2026-11-29: "always written, in the way of my brand logo", with the
     clip "written by hand, one line"; "balanced in size, neither too big nor too small").
     The writing is assets/film/logo-draw.bin, the map film.js makes from that clip (each ink
     pixel's alpha and the moment the pen first lights it), so the strokes come in the clip's
     own order and pace: written in 3 s, resting whole, fading, written again. The heading's
     words stay in the page (transparent: what a reader, a screen reader or a crawler gets);
     the still in the CSS is the rest state and is back whenever the writer is not running.
     Writing is not movement, so it runs under Reduce Motion too, like the film's own writer.
     It runs only while the name is on screen, not covered by the next card, and the page is
     shown. Independent of the take: the scroll never waits for it. ---- */
  (function writeTheName() {
    const card = document.getElementById('aiBuild');
    const name = card ? card.querySelector('.sx-ai-name') : null;
    const url = name ? name.getAttribute('data-ai-draw') : '';
    if (!name || !url || name.querySelector('.sx-ai-ink')) return;
    const canvas = document.createElement('canvas');
    const g = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
    if (!g) return;
    canvas.className = 'sx-ai-ink paper-decor';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.width = 831;
    canvas.height = 150;
    name.appendChild(canvas);

    /* the map's 900 x 200 frame cropped to its ink, exactly as the still is */
    const CROP_X = 41;
    const CROP_Y = 26;
    const CROP_W = 831;
    const CROP_H = 150;
    const Q = 1023;           /* the map's time steps over the write */
    const SOFT = 0.012;       /* the wet front, as film's painter has it */
    const WRITE_MS = 3000;    /* the clip's own write */
    const HOLD_MS = 4200;     /* the name rests whole */
    const FADE_MS = 700;      /* then it goes, softly */
    const GAP_MS = 450;       /* the empty line, then the pen again */
    const FIRST_MS = 1500;    /* the first time: the still a moment, then it is written */
    const RECHECK_MS = 1500;

    let data = null;
    let off = null;
    let oc = null;
    let image = null;
    let done = 0;
    let cw = 0;
    let ch = 0;
    let ink = '';
    let raf = 0;
    let timer = 0;
    let phase = 'rest';
    let t0 = 0;
    let running = false;
    let onScreen = false;
    let loading = false;
    let heard = 0;            /* writings heard so far: the first at full voice, the rest softer */

    const readInk = () => { ink = getComputedStyle(canvas).color || '#141414'; };
    /* the canvas at the box's size on screen (the deck's own scale included), 2x at most */
    const fit = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.min(2048, Math.max(2, Math.round(r.width * dpr)));
      const h = Math.min(512, Math.max(2, Math.round(r.height * dpr)));
      if (w === cw && h === ch) return false;
      cw = w;
      ch = h;
      canvas.width = w;
      canvas.height = h;
      return true;
    };
    /* the buffer holds the written state at moment p (0..1 of the write), forward only */
    const paintTo = (p) => {
      const W = data.W;
      const n = data.n;
      const idx = data.idx;
      const tq = data.tq;
      const al = data.al;
      const o = image.data;
      let x0 = W;
      let y0 = data.H;
      let x1 = -1;
      let y1 = -1;
      let lo = done;
      for (let k = done; k < n; k++) {
        const dt = p - tq[k] / Q;
        if (dt <= 0) break;
        const a = dt >= SOFT ? 1 : dt / SOFT;
        const i = idx[k];
        o[(i << 2) + 3] = al[k] * a;
        if (a === 1 && k === lo) lo += 1;
        const x = i % W;
        const y = (i / W) | 0;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
      done = lo;
      if (x1 >= 0) oc.putImageData(image, 0, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
    };
    const empty = () => {
      if (image) image.data.fill(0);
      if (oc) oc.clearRect(0, 0, data.W, data.H);
      done = 0;
    };
    /* the buffer's ink crop onto the canvas, in the page's ink */
    const compose = () => {
      fit();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-over';
      g.clearRect(0, 0, cw, ch);
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';
      g.drawImage(off, CROP_X, CROP_Y, CROP_W, CROP_H, 0, 0, cw, ch);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = ink || '#141414';
      g.fillRect(0, 0, cw, ch);
      g.globalCompositeOperation = 'source-over';
    };
    const cancel = () => {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      if (timer) { clearTimeout(timer); timer = 0; }
    };
    /* the still: the whole name, the resting look */
    const rest = () => {
      cancel();
      phase = 'rest';
      name.classList.remove('is-writing');
      canvas.style.opacity = '';
      if (cw) g.clearRect(0, 0, cw, ch);
    };
    /* covered: the next card has risen over the first one (the stack keeps it in place), or
       something else lies on the name; one hit test, only between two passes */
    const covered = () => {
      const r = name.getBoundingClientRect();
      if (!r.width || r.bottom <= 0 || r.top >= innerHeight) return true;
      const x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2));
      const y = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
      const hit = document.elementFromPoint(x, y);
      return !!hit && !card.contains(hit);
    };
    /* the whole name on the canvas in place of the still (the same crop: no visible change) */
    const whole = () => {
      readInk();
      empty();
      paintTo(1 + SOFT * 2);
      compose();
      canvas.style.opacity = '';
      name.classList.add('is-writing');
    };

    function frame(now) {
      raf = 0;
      if (!running) return;
      if (phase === 'write') {
        const p = Math.min(1, (now - t0) / WRITE_MS);
        const was = done;
        paintTo(p >= 1 ? 1 + SOFT * 2 : p);
        compose();
        /* the pen is heard as it writes (js/sound.js): by the ink it lays, silent where it lifts */
        const ink = Math.sqrt((done - was) / Math.max(1, data.n / 150));
        const sounded = ink > 0 && window.__bqSound?.hold('pen', Math.min(1, ink) * (heard ? .5 : .95));
        if (p >= 1) {
          if (sounded) heard += 1;
          phase = 'hold';
          timer = setTimeout(next, HOLD_MS);
          return;
        }
      } else if (phase === 'fade') {
        const f = Math.min(1, (now - t0) / FADE_MS);
        canvas.style.opacity = String(1 - f * f * (3 - 2 * f));
        if (f >= 1) {
          phase = 'gap';
          empty();
          g.clearRect(0, 0, cw, ch);
          canvas.style.opacity = '';
          timer = setTimeout(next, GAP_MS);
          return;
        }
      }
      raf = requestAnimationFrame(frame);
    }
    /* away from the page's top the name stays whole: re-written on its timer it was missing
       or half drawn while the card played and while the next card rose over it */
    const away = () => (window.scrollY || window.pageYOffset || 0) > 40;
    function next() {
      timer = 0;
      if (!running) return;
      if (away() && phase === 'hold') {
        timer = setTimeout(next, RECHECK_MS);
        return;
      }
      if (covered()) {
        rest();
        timer = setTimeout(wake, RECHECK_MS);
        return;
      }
      if (phase === 'hold') {
        phase = 'fade';
      } else if (phase === 'gap') {
        readInk();
        empty();
        phase = 'write';
      } else {
        return;
      }
      t0 = performance.now();
      raf = requestAnimationFrame(frame);
    }
    function wake() {
      timer = 0;
      if (!running || !data) return;
      if (covered()) {
        timer = setTimeout(wake, RECHECK_MS);
        return;
      }
      whole();
      phase = 'hold';
      timer = setTimeout(next, FIRST_MS);
    }
    /* film.js lends the map's loader (it decodes the map once for every writer on the page) */
    const load = () => {
      if (data || loading) return;
      const film = window.__bqFilm;
      if (!film || typeof film.loadDrawMap !== 'function') {
        if (!timer) timer = setTimeout(() => { timer = 0; load(); }, 400);
        return;
      }
      loading = true;
      Promise.resolve(film.loadDrawMap(url)).then((d) => {
        loading = false;
        if (!d || !(d.n > 0) || !(d.W >= CROP_X + CROP_W) || !(d.H >= CROP_Y + CROP_H)) return;
        const buffer = document.createElement('canvas');
        buffer.width = d.W;
        buffer.height = d.H;
        const bc = buffer.getContext('2d');
        if (!bc) return;
        data = d;
        off = buffer;
        oc = bc;
        image = bc.createImageData(d.W, d.H);
        if (running) { cancel(); wake(); }
      }, () => { loading = false; /* the still stays: the name is shown whole */ });
    };
    const sync = () => {
      const want = onScreen && !document.hidden;
      if (want === running) return;
      running = want;
      if (!want) { rest(); return; }
      if (!data) { load(); return; }
      cancel();
      wake();
    };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        onScreen = entries[entries.length - 1].isIntersecting;
        sync();
      }).observe(name);
    } else {
      onScreen = true;
      sync();
    }
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('scroll', () => {
      if (!running || !data || !away()) return;
      if (phase === 'write' || phase === 'fade' || phase === 'gap') {
        cancel();
        whole();
        phase = 'hold';
        timer = setTimeout(next, RECHECK_MS);
      }
    }, { passive: true });
    /* a new theme or a new size: the resting name is drawn again in the new ink */
    const redraw = () => {
      if (phase === 'hold' && data) { readInk(); compose(); }
    };
    if (typeof MutationObserver === 'function') {
      new MutationObserver(redraw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }
    if (typeof ResizeObserver === 'function') new ResizeObserver(redraw).observe(name);
  })();
})();
