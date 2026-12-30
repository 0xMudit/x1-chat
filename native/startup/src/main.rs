#![windows_subsystem = "windows"]
use std::{
    cell::RefCell,
    io::{self, BufRead},
    ptr::{null, null_mut},
    sync::mpsc,
    thread,
    time::{Duration, Instant},
};
use windows_sys::{
    core::w,
    Win32::{
        Foundation::*,
        Graphics::Gdi::*,
        System::LibraryLoader::GetModuleHandleW,
        UI::{HiDpi::*, WindowsAndMessaging::*},
    },
};
const ART: &[u8] = include_bytes!("../valley.bgrx");
const LOGO: &[u8] = include_bytes!("../logo.bgrx");
const W: i32 = 498;
const H: i32 = 350;
fn wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(Some(0)).collect()
}
fn rgb(r: u32, g: u32, b: u32) -> u32 {
    r | (g << 8) | (b << 16)
}
struct View {
    start: Instant,
    width: i32,
    height: i32,
    dc: HDC,
    bitmap: HBITMAP,
    head: HFONT,
    body: HFONT,
    stage: String,
    percent: Option<i32>,
    motion: bool,
}
thread_local! {static VIEW:RefCell<Option<View>>=const{RefCell::new(None)};}
impl View {
    unsafe fn new(hwnd: HWND, start: Instant, width: i32, height: i32) -> Self {
        let dc = GetDC(hwnd);
        let buffer = CreateCompatibleDC(dc);
        let bitmap = CreateCompatibleBitmap(dc, width, height);
        ReleaseDC(hwnd, dc);
        SelectObject(buffer, bitmap);
        let font = |size: i32, weight: i32| {
            CreateFontW(
                -size * width / W,
                0,
                0,
                0,
                weight,
                0,
                0,
                0,
                1,
                0,
                0,
                5,
                0,
                w!("Segoe UI"),
            )
        };
        let mut animate = 1i32;
        SystemParametersInfoW(
            SPI_GETCLIENTAREAANIMATION,
            0,
            (&mut animate as *mut i32).cast(),
            0,
        );
        let v = Self {
            start,
            width,
            height,
            dc: buffer,
            bitmap,
            head: font(30, 650),
            body: font(14, 400),
            stage: "Starting X1 Chat…".into(),
            percent: None,
            motion: animate != 0,
        };
        v.background();
        v
    }
    fn s(&self, v: i32) -> i32 {
        v * self.width / W
    }
    unsafe fn rectangle(&self, x: i32, y: i32, r: i32, b: i32, color: u32) {
        SetDCBrushColor(self.dc, color);
        FillRect(
            self.dc,
            &RECT {
                left: x,
                top: y,
                right: r,
                bottom: b,
            },
            GetStockObject(DC_BRUSH),
        );
    }
    unsafe fn label(&self, font: HFONT, t: &str, x: i32, y: i32, h: i32, color: u32) {
        SelectObject(self.dc, font);
        SetTextColor(self.dc, color);
        let mut rect = RECT {
            left: self.s(x.max(10)),
            right: self.width - self.s(10),
            top: self.s(y),
            bottom: self.s(y + h),
        };
        DrawTextW(
            self.dc,
            wide(t).as_ptr(),
            -1,
            &mut rect,
            (if x == 0 { DT_CENTER } else { DT_LEFT })
                | DT_SINGLELINE
                | DT_VCENTER
                | DT_NOPREFIX
                | DT_END_ELLIPSIS,
        );
    }
    unsafe fn background(&self) {
        let dark = rgb(23, 22, 26);
        self.rectangle(0, 0, self.width, self.height, dark);
        let mut info: BITMAPINFO = std::mem::zeroed();
        let h = &mut info.bmiHeader;
        h.biSize = std::mem::size_of::<BITMAPINFOHEADER>() as u32;
        h.biWidth = 1086;
        h.biHeight = -362;
        h.biPlanes = 1;
        h.biBitCount = 32;
        SetStretchBltMode(self.dc, HALFTONE);
        SetBrushOrgEx(self.dc, 0, 0, null_mut());
        StretchDIBits(
            self.dc,
            0,
            0,
            self.width,
            self.s(166),
            0,
            0,
            1086,
            362,
            ART.as_ptr().cast(),
            &info,
            DIB_RGB_COLORS,
            SRCCOPY,
        );
        let shade = CreateCompatibleDC(self.dc);
        let pixel = CreateCompatibleBitmap(self.dc, 1, 1);
        let old = SelectObject(shade, pixel);
        SetPixel(shade, 0, 0, dark);
        for y in self.s(78)..self.s(166) {
            let t = (y - self.s(78)) as f32 / (self.s(164) - self.s(78)) as f32;
            let a = (255. * t * t * (3. - 2. * t)).round() as u8;
            GdiAlphaBlend(
                self.dc,
                0,
                y,
                self.width,
                1,
                shade,
                0,
                0,
                1,
                1,
                BLENDFUNCTION {
                    BlendOp: 0,
                    BlendFlags: 0,
                    SourceConstantAlpha: a,
                    AlphaFormat: 0,
                },
            );
        }
        SelectObject(shade, old);
        DeleteObject(pixel);
        DeleteDC(shade);
        SetBkMode(self.dc, TRANSPARENT as i32);
        info.bmiHeader.biWidth = 144;
        info.bmiHeader.biHeight = -144;
        StretchDIBits(
            self.dc,
            self.s(168),
            self.s(167),
            self.s(48),
            self.s(48),
            0,
            0,
            144,
            144,
            LOGO.as_ptr().cast(),
            &info,
            DIB_RGB_COLORS,
            SRCCOPY,
        );
        let version = std::env::args().nth(1).unwrap_or_default();
        self.label(self.head, "X1 Chat", 230, 159, 38, rgb(255, 245, 233));
        self.label(self.body, &version, 231, 195, 21, rgb(255, 161, 120));
        let x = self.width - self.s(22);
        let y = self.s(22);
        let r = self.s(12);
        SelectObject(self.dc, GetStockObject(NULL_PEN));
        SelectObject(self.dc, GetStockObject(DC_BRUSH));
        SetDCBrushColor(self.dc, rgb(72, 42, 45));
        Ellipse(self.dc, x - r, y - r, x + r + 1, y + r + 1);
        let pen = CreatePen(PS_SOLID, self.s(1).max(1), rgb(255, 241, 228));
        let old = SelectObject(self.dc, pen);
        let d = self.s(4);
        for sign in [-1, 1] {
            MoveToEx(self.dc, x - d, y - d * sign, null_mut());
            LineTo(self.dc, x + d + 1, y + (d + 1) * sign);
        }
        SelectObject(self.dc, old);
        DeleteObject(pen);
        self.status();
    }
    unsafe fn status(&self) {
        self.rectangle(0, self.s(220), self.width, self.s(251), rgb(23, 22, 26));
        self.label(self.body, &self.stage, 0, 224, 24, rgb(207, 196, 194));
    }
    unsafe fn frame(&self) {
        let y = self.s(259);
        let x = self.s(149);
        let n = self.s(200);
        let phase = (self.start.elapsed().as_secs_f64() / 1.65).fract();
        let center = if self.motion { phase * 1.6 - 0.3 } else { 0.5 };
        for i in 0..n {
            let pos = i as f64 / n as f64;
            let strength = if let Some(p) = self.percent {
                if pos * 100. < p as f64 {
                    1.0
                } else {
                    0.0
                }
            } else {
                (1. - (pos - center).abs() / 0.32).max(0.).powi(2)
            };
            let c = rgb(
                60 + (195. * strength) as u32,
                52 + (120. * strength) as u32,
                54 + (68. * strength) as u32,
            );
            self.rectangle(x + i, y, x + i + 1, y + self.s(3), c)
        }
    }
}
impl Drop for View {
    fn drop(&mut self) {
        unsafe {
            DeleteDC(self.dc);
            for x in [self.bitmap, self.head, self.body] {
                DeleteObject(x);
            }
        }
    }
}
unsafe extern "system" fn window_proc(hwnd: HWND, msg: u32, wp: WPARAM, lp: LPARAM) -> LRESULT {
    match msg {
        WM_ERASEBKGND => return 1,
        WM_CTLCOLOREDIT => {
            let dc = wp as HDC;
            let panel = rgb(44, 41, 46);
            SetTextColor(dc, rgb(255, 245, 235));
            SetBkColor(dc, panel);
            SetDCBrushColor(dc, panel);
            return GetStockObject(DC_BRUSH) as LRESULT;
        }
        WM_NCHITTEST => {
            let mut pt = POINT {
                x: lp as i16 as i32,
                y: (lp >> 16) as i16 as i32,
            };
            ScreenToClient(hwnd, &mut pt);
            let mut rect: RECT = std::mem::zeroed();
            GetClientRect(hwnd, &mut rect);
            let area = rect.right * 40 / W;
            return if (pt.x >= rect.right - area && pt.y <= area) || pt.y >= rect.right * 270 / W {
                HTCLIENT as isize
            } else {
                HTCAPTION as isize
            };
        }
        WM_LBUTTONUP => {
            if (lp >> 16) as i16 <= (GetDpiForSystem() * 40 / 96) as i16 {
                PostMessageW(hwnd, WM_CLOSE, 0, 0);
            }
            return 0;
        }
        WM_PAINT => {
            let mut ps: PAINTSTRUCT = std::mem::zeroed();
            let dc = BeginPaint(hwnd, &mut ps);
            VIEW.with(|v| {
                if let Some(ui) = v.borrow().as_ref() {
                    ui.frame();
                    let r = ps.rcPaint;
                    BitBlt(
                        dc,
                        r.left,
                        r.top,
                        r.right - r.left,
                        r.bottom - r.top,
                        ui.dc,
                        r.left,
                        r.top,
                        SRCCOPY,
                    );
                }
            });
            EndPaint(hwnd, &ps);
            return 0;
        }
        _ => {}
    }
    DefWindowProcW(hwnd, msg, wp, lp)
}
fn main() {
    unsafe { run() }
}
unsafe fn run() {
    let start = Instant::now();
    SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_SYSTEM_AWARE);
    let scale = |n: i32| n * GetDpiForSystem() as i32 / 96;
    let module = GetModuleHandleW(null());
    let class = WNDCLASSW {
        hInstance: module,
        lpfnWndProc: Some(window_proc),
        lpszClassName: w!("X1Sunset"),
        hCursor: LoadCursorW(null_mut(), IDC_ARROW),
        ..Default::default()
    };
    if RegisterClassW(&class) == 0 {
        return;
    }
    let (w, h) = (scale(W), scale(H));
    let hwnd = CreateWindowExW(
        WS_EX_APPWINDOW,
        w!("X1Sunset"),
        w!("X1 Chat"),
        WS_POPUP | WS_SYSMENU | WS_CLIPCHILDREN,
        (GetSystemMetrics(SM_CXSCREEN) - w) / 2,
        (GetSystemMetrics(SM_CYSCREEN) - h) / 2,
        w,
        h,
        null_mut(),
        null_mut(),
        module,
        null(),
    );
    if hwnd.is_null() {
        return;
    }
    let radius = scale(32);
    SetWindowRgn(
        hwnd,
        CreateRoundRectRgn(0, 0, w + 1, h + 1, radius, radius),
        0,
    );
    VIEW.with(|v| *v.borrow_mut() = Some(View::new(hwnd, start, w, h)));
    // This is a plain draft. Never submit a command or write the text to a file.
    let edit = CreateWindowExW(
        0,
        w!("EDIT"),
        null(),
        WS_CHILD | WS_VISIBLE | WS_TABSTOP | ES_AUTOHSCROLL as u32,
        scale(32),
        scale(298),
        scale(434),
        scale(27),
        hwnd,
        null_mut(),
        module,
        null(),
    );
    if !edit.is_null() {
        VIEW.with(|v| {
            if let Some(ui) = v.borrow().as_ref() {
                ui.label(
                    ui.body,
                    "Start a draft while X1 opens",
                    32,
                    270,
                    23,
                    rgb(255, 167, 128),
                );
                SendMessageW(edit, WM_SETFONT, ui.body as WPARAM, 0);
            }
        });
        use windows_sys::Win32::UI::Controls::{EM_SETLIMITTEXT, EM_SETMARGINS};
        SendMessageW(edit, EM_SETLIMITTEXT, 4096, 0);
        SendMessageW(
            edit,
            EM_SETMARGINS,
            EC_LEFTMARGIN as WPARAM,
            scale(8) as LPARAM,
        );
    }
    ShowWindow(hwnd, SW_SHOW);
    // STARTUPINFO may override the first ShowWindow in a packaged launch.
    if IsWindowVisible(hwnd) == 0 {
        ShowWindow(hwnd, SW_SHOW);
    }
    if IsWindowVisible(hwnd) == 0 {
        return;
    }
    if !edit.is_null() {
        windows_sys::Win32::UI::Input::KeyboardAndMouse::SetFocus(edit);
    }
    UpdateWindow(hwnd);
    println!("visible");
    // The Electron parent owns single-instance locking and all model access.
    // Dropping the pipe also closes this window if the parent dies.
    let (tx, rx) = mpsc::channel();
    thread::spawn(move || {
        for line in io::stdin().lock().lines().map_while(Result::ok) {
            if tx.send(line).is_err() {
                break;
            }
        }
    });
    let mut msg: MSG = std::mem::zeroed();
    loop {
        while PeekMessageW(&mut msg, null_mut(), 0, 0, PM_REMOVE) != 0 {
            if msg.message == WM_KEYDOWN && msg.wParam == 27 {
                PostMessageW(hwnd, WM_CLOSE, 0, 0);
            }
            TranslateMessage(&msg);
            DispatchMessageW(&msg);
        }
        if IsWindow(hwnd) == 0 {
            std::process::exit(2)
        }
        loop {
            match rx.try_recv() {
                Ok(line) if line == "focus" => {
                    SetForegroundWindow(hwnd);
                }
                Ok(line) => {
                    if let Some((percent, status)) = line.split_once(':') {
                        VIEW.with(|v| {
                            if let Some(ui) = v.borrow_mut().as_mut() {
                                ui.stage = status.into();
                                ui.percent = percent.parse::<i32>().ok().map(|p| p.clamp(0, 100));
                                ui.status();
                            }
                        });
                        SetWindowTextW(hwnd, wide(&format!("X1 Chat · {}", status)).as_ptr());
                        InvalidateRect(hwnd, null(), 0);
                    }
                }
                Err(mpsc::TryRecvError::Empty) => break,
                Err(mpsc::TryRecvError::Disconnected) => {
                    if !edit.is_null() {
                        let mut text = [0u16; 4097];
                        let len = GetWindowTextW(edit, text.as_mut_ptr(), text.len() as i32);
                        if len > 0 {
                            println!(
                                "draft:{}",
                                String::from_utf16_lossy(&text[..len as usize])
                                    .replace(['\r', '\n'], " ")
                            );
                        }
                    }
                    DestroyWindow(hwnd);
                    return;
                }
            }
        }
        VIEW.with(|v| {
            if let Some(ui) = v.borrow().as_ref() {
                if ui.motion && ui.percent.is_none() {
                    InvalidateRect(
                        hwnd,
                        &RECT {
                            left: ui.s(149),
                            right: ui.s(349),
                            top: ui.s(259),
                            bottom: ui.s(262),
                        },
                        0,
                    );
                }
            }
        });
        thread::sleep(Duration::from_millis(22))
    }
}
