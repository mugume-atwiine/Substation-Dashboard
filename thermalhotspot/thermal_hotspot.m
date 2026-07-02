% ============================================================
%  thermal_hotspot.m  —  Single annotated image with H1, H2... labels
%  Digital Twin Substation · Makerere University
% ============================================================

clear; clc;

baseDir       = 'D:\Desktop\Dashboard design\thermalhotspot\frames';
pngPath       = fullfile(baseDir, 'latest.png');
annotatedDir  = fullfile(baseDir, 'annotated');
annotatedPath = fullfile(annotatedDir, 'latest_annotated.png');
alertPath     = fullfile(baseDir, 'alert.json');
jsonPath      = fullfile(baseDir, 'latest.json');

POLL_INTERVAL   = 0.2;
MIN_REGION_AREA = 50;
BOX_THICKNESS   = 3;

if ~exist(annotatedDir, 'dir')
    mkdir(annotatedDir);
end

fprintf('===========================================\n');
fprintf('  Thermal Hotspot Detection  —  Running\n');
fprintf('  Watching: %s\n', pngPath);
fprintf('===========================================\n\n');

lastMtime  = 0;
frameCount = 0;

while true
    try
        if exist(pngPath, 'file')
            info  = dir(pngPath);
            mtime = info.datenum;

            if mtime > lastMtime
                lastMtime  = mtime;
                frameCount = frameCount + 1;

                % ── Read image — always force uint8 ──────────
                img = imread(pngPath);
                if ~isa(img, 'uint8')
                    img = im2uint8(img);
                end

                % ── Run HSV mask ──────────────────────────────
                [BW, ~] = createMask(img);

                % ── Find regions, filter noise ────────────────
                stats   = regionprops(BW, 'BoundingBox', 'Area', 'Centroid');
                valid   = stats([stats.Area] >= MIN_REGION_AREA);
                nSpots  = length(valid);

                % ── Start annotation copy ─────────────────────
                annotated = img;

                % ── Build label positions for insertText ──────
                positions = zeros(nSpots, 2);
                labels    = cell(nSpots, 1);

                for k = 1:nSpots
                    bb = round(valid(k).BoundingBox);   % [x y w h]
                    x1 = max(bb(1), 1);
                    y1 = max(bb(2), 1);
                    x2 = min(bb(1) + bb(3) - 1, size(annotated, 2));
                    y2 = min(bb(2) + bb(4) - 1, size(annotated, 1));
                    t  = BOX_THICKNESS;

                    % ── Red bounding box (pixel manipulation) ──
                    % Top
                    r1 = y1; r2 = min(y1+t-1, y2);
                    annotated(r1:r2, x1:x2, 1) = 255;
                    annotated(r1:r2, x1:x2, 2) = 0;
                    annotated(r1:r2, x1:x2, 3) = 0;
                    % Bottom
                    r1 = max(y2-t+1, y1); r2 = y2;
                    annotated(r1:r2, x1:x2, 1) = 255;
                    annotated(r1:r2, x1:x2, 2) = 0;
                    annotated(r1:r2, x1:x2, 3) = 0;
                    % Left
                    c1 = x1; c2 = min(x1+t-1, x2);
                    annotated(y1:y2, c1:c2, 1) = 255;
                    annotated(y1:y2, c1:c2, 2) = 0;
                    annotated(y1:y2, c1:c2, 3) = 0;
                    % Right
                    c1 = max(x2-t+1, x1); c2 = x2;
                    annotated(y1:y2, c1:c2, 1) = 255;
                    annotated(y1:y2, c1:c2, 2) = 0;
                    annotated(y1:y2, c1:c2, 3) = 0;

                    % Label position: just above top-left corner
                    labelX = max(x1, 1);
                    labelY = max(y1 - 2, 1);
                    positions(k, :) = [labelX, labelY];
                    labels{k} = sprintf('H%d', k);
                end

                % ── Insert text labels (Computer Vision Toolbox)
                if nSpots > 0
                    try
                        annotated = insertText(annotated, positions, labels, ...
                            'FontSize',    14,          ...
                            'TextColor',   'yellow',    ...
                            'BoxColor',    'red',       ...
                            'BoxOpacity',  0.75,        ...
                            'AnchorPoint', 'LeftBottom');
                    catch
                        % Computer Vision Toolbox not available — boxes drawn,
                        % labels skipped. Install toolbox to enable labels.
                        fprintf('[WARN] insertText not available — labels skipped\n');
                    end
                end

                % ── Save single annotated PNG ─────────────────
                imwrite(annotated, annotatedPath);

                % ── Read temperature range from latest.json ───
                maxTemp = NaN; minTemp = NaN;
                if exist(jsonPath, 'file')
                    try
                        jdata   = jsondecode(fileread(jsonPath));
                        maxTemp = jdata.max;
                        minTemp = jdata.min;
                    catch; end
                end

                % ── Write alert.json ──────────────────────────
                alert.timestamp  = datestr(now, 'yyyy-mm-ddTHH:MM:SS');
                alert.frame      = frameCount;
                alert.maxTemp    = maxTemp;
                alert.minTemp    = minTemp;
                alert.hotspots   = nSpots;
                alert.hasHotspot = nSpots > 0;
                fid = fopen(alertPath, 'w');
                fprintf(fid, '%s', jsonencode(alert));
                fclose(fid);

                % ── Console ───────────────────────────────────
                if nSpots > 0
                    lbl = strjoin(labels, ', ');
                    fprintf('[%4d]  Max=%.1f°C  Regions=%d (%s)  *** HOTSPOT ***\n', ...
                        frameCount, maxTemp, nSpots, lbl);
                else
                    fprintf('[%4d]  Max=%.1f°C  No hotspot\n', frameCount, maxTemp);
                end
            end
        else
            fprintf('  Waiting for latest.png ...\r');
        end

    catch ME
        fprintf('[ERROR] Frame %d: %s\n', frameCount, ME.message);
    end

    pause(POLL_INTERVAL);
end