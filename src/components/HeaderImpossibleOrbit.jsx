import {useEffect,useRef} from 'react';
import './HeaderImpossibleOrbit.css';
// Exact vector components and orbital projection from the approved Impossible Orbit X demo.
const data=[{"d":"M 523 716.35 C 522.67 716.26 522.34 716.61 522 716.55 C 519.44 716.14 516.25 713.74 514 712.49 C 507.81 709.03 501.72 705.53 496 701.28 C 493.18 699.19 490.73 696.68 488 694.5 C 460.22 672.34 446.39 635.02 449.38 600 C 450.73 584.14 456.24 567.87 464.01 554 C 481.69 522.49 510.21 500.73 542 484.9 C 560.27 475.8 580.14 468.82 600 464.47 C 603.33 463.75 606.62 462.43 610 461.77 C 615.3 460.73 620.67 459.7 626 458.8 C 648.36 455.02 671.38 454.26 694 455.17 C 707.72 455.72 721.45 456.61 735 458.79 C 749.1 461.06 763.19 464.11 777 467.77 C 784.41 469.74 791.78 472.58 799.21 474 C 799.26 473.63 799.65 473.37 799.72 473 C 800.01 471.43 799.74 469.6 799.79 468 C 799.94 462.73 800.06 457.19 800.94 452 C 802.69 441.77 805.2 431.75 808.76 422 C 813.84 408.12 821.82 394.04 831.74 383 C 845.64 367.52 863.41 355.82 882 346.79 C 897.49 339.27 914.4 333.96 931 329.75 C 939.46 327.61 949.02 327.24 957 324.11 C 949.44 321.4 940.24 320.35 932 319.3 C 930.94 319.16 930.04 318.68 929 318.51 C 923.13 317.58 916.94 317.55 911 317.25 C 899.95 316.69 889.05 316.73 878 317.49 C 872.3 317.88 866.62 318.82 861 319.81 C 858.17 320.3 854.88 321.8 852 321.65 C 851.64 321.64 851.36 321.22 851 321.23 C 853.3 289.17 859.99 255.43 877.79 228 C 893.86 203.25 918.08 185.31 945 173.8 C 949.91 171.7 955 170.2 960 168.5 C 967.83 165.84 975.86 163.89 984 162.49 C 990.91 161.3 997.97 159.97 1005 160.06 C 1004.98 160.4 1005.37 160.66 1005.37 161 C 1005.37 162.03 1004.74 163.02 1004.51 164 C 1003.88 166.67 1003.14 169.34 1002.5 172 C 1000.67 179.69 998.79 187.36 996.71 195 C 991.29 214.94 986.33 235 981.33 255 C 979.41 262.69 977.13 270.3 975.25 278 C 974.36 281.69 973.1 285.32 972.2 289 C 972.03 289.72 971.57 290.2 971.55 291 C 971.54 291.36 971.96 291.65 971.92 292 C 982.16 292.64 992.69 292.16 1003 292.16 C 1024 292.16 1045 292.04 1066 292.15 C 1074 292.2 1082 292.15 1090 292.09 C 1092.67 292.08 1095.33 292.06 1098 292.08 C 1099.48 292.08 1101.59 291.74 1103 292.17 C 1103.37 292.29 1103.45 292.91 1103.83 293 C 1100.45 307.33 1097.58 322.57 1091.32 336 C 1081.41 357.27 1065.93 376 1043 383.43 C 1032.05 386.98 1020.41 386.94 1009 386.51 C 1002.34 386.26 995.67 386.71 989 386.66 C 982.99 386.63 976.95 386.33 971 386.85 C 970.51 392.09 970.73 397.64 970.75 403 C 970.78 411.67 970.77 420.33 970.77 429 C 970.78 455.33 970.8 481.67 970.8 508 C 970.8 524 970.72 540 970.76 556 C 970.79 573.4 971 591.76 977.86 608 C 984.48 623.67 997.91 635.37 1014 640.54 C 1031.13 646.04 1050.05 644.68 1067 639.34 C 1082.1 634.58 1095.24 625.42 1108 616.34 C 1107.94 616.62 1108.52 616.72 1108.52 617 C 1108.52 617.22 1107.53 618.83 1107.44 619 C 1106.52 620.65 1105.68 622.35 1104.77 624 C 1102.53 628.08 1100.32 632.1 1097.75 636 C 1088.39 650.15 1077.16 662.86 1064 673.59 C 1025.17 705.22 970.91 713.12 923 701.09 C 881.14 690.57 842.72 670.15 804 651.72 C 785.35 642.84 765.96 636.07 746.6 629 C 746.89 628.93 746.72 628.29 747 628.19 C 749.11 627.45 752.75 628.05 755 628.05 C 760.32 628.06 765.68 628.06 771 627.87 C 782.06 627.47 793.1 626.26 804 624.49 C 809.09 623.66 813.99 622.02 819 620.85 C 834.27 617.26 849.4 611.42 863 603.63 C 871.82 598.57 880.9 593.78 889 587.52 C 898.62 580.08 907.81 571.89 916 562.88 C 920.42 558.02 924.64 553.12 928.76 548 C 931.34 544.79 934.18 541.59 936.07 538 C 929.32 532.48 922.38 527.1 915 522.5 C 899.54 512.86 881.73 506.24 864 502.28 C 857.41 500.81 850.75 499.19 844 498.51 C 828.29 496.92 812.71 496.94 797 498.49 C 783.58 499.81 770.84 503.83 758 507.37 C 748.32 510.04 739.12 514.04 730 518.23 C 720.82 522.46 711.57 527.07 703 532.52 C 680.68 546.71 659.7 562.78 640 580.49 C 634.93 585.05 630.05 589.85 625 594.43 C 622.44 596.75 619.99 600.59 617 602.29 C 616.7 602.46 616.29 602.31 616 602.49 C 611.41 598.42 606.9 594.21 602 590.48 C 589.45 580.93 573.47 575.33 558 573.25 C 553.68 572.67 548.4 571.34 544 572.32 C 543.62 572.4 543.38 572.84 543 572.9 C 546.98 577.52 551.72 581.76 555.16 587 C 562.75 598.55 567.81 613.09 567.27 627 C 566.49 647.02 556.5 665.66 545.71 682 C 543.11 685.94 540.91 690.13 538.22 694 C 533.07 701.4 527.83 708.73 523 716.35 Z M 867 554.18 C 864.11 553.51 861.54 553.09 859.27 551 C 854.26 546.4 853.92 537.66 859 532.98 C 861.59 530.59 864.66 530.04 868 529.64 C 870.55 530.1 872.82 530.44 875 532 C 880.84 536.19 881.06 546.38 875.66 551 C 873.04 553.25 870.32 553.81 867 554.18 Z","fill":"#022F60","cx":777.4549999999999,"cy":438.29,"i":0},{"d":"M 458 488.55 C 457.97 488.32 457.58 488.24 457.54 488 C 456.91 484.45 458.12 480.51 458.5 477 C 459.02 472.26 459.62 467.67 460.48 463 C 463.66 445.8 468.64 428.77 476.27 413 C 482.13 400.88 488.14 389.04 495.94 378 C 520.24 343.61 553.97 316.54 593 300.85 C 608.08 294.79 623.96 291.01 640 288.48 C 672.19 283.41 704.8 283.66 737 288.49 C 761.53 292.16 784.74 299.62 807 310.49 C 812.1 312.98 816.97 315.89 822 318.52 C 826.56 320.9 831.27 323.45 834.93 327 C 807.66 343.51 786.38 367.56 770.52 395 C 766.83 401.4 763.52 408.25 760.46 415 C 758.91 418.43 757.7 422.04 756 425.36 C 752.08 423.34 748.61 420.32 745 417.61 C 739.67 413.59 733.85 409.72 728 406.52 C 714.65 399.22 699.98 393.42 685 390.65 C 649.34 384.05 613.37 390.36 580 403.18 C 533.13 421.17 492.64 452.51 458 488.55 Z ","fill":"#022F60","cx":645.92,"cy":385.98,"i":1},{"d":"M 536 721.12 C 537.61 716.93 540.51 712.9 543.08 709 C 547.73 701.93 552.34 694.89 557.26 688 C 574.15 664.33 596.55 640.94 625 631.85 C 653.7 622.68 684.2 624.3 713 632.52 C 744.6 641.53 774.01 656.01 803 671.3 C 810.53 675.27 818.42 678.64 826 682.51 C 839.12 689.21 852.34 695.99 866 701.49 C 878.47 706.52 890.98 711.33 904 714.78 C 906.98 715.57 909.98 716.77 913 717.39 C 919.93 718.8 926.99 720.33 934 721.25 C 940.03 722.04 948.16 722.11 953 723.05 C 952.71 723.22 952.26 722.92 952 723.13 C 951.53 723.51 951.52 724.34 951 724.66 C 949.71 725.43 946.45 725.19 945 725.3 C 941.01 725.6 937.01 725.81 933 725.83 C 924.65 725.89 916.34 725.94 908 725.65 C 834.25 723 768.54 683.62 695 679.63 C 657.79 677.61 621.36 686.34 587 699.76 C 577.22 703.57 567.59 707.69 558 711.97 C 553.28 714.07 548.71 716.4 544 718.52 C 542.02 719.41 539.15 721.64 537 721.73 C 536.61 721.75 536.39 721.09 536 721.12 Z","fill":"#0BA6CB","cx":744.5,"cy":674.31,"i":2},{"d":"M 314.300 789.34 C 314.570 786.17 313.910 782.1 314.680 779 C 314.760 778.69 315.240 778.57 315.300 778.26 L 333.300 778.15 C 333.360 778.51 333.880 778.65 333.960 779 C 334.740 782.27 333.960 786.63 333.950 790 C 333.950 798 334.020 806 333.980 814 C 333.890 831 334.280 848.01 333.910 865 C 333.640 865.05 333.580 865.52 333.300 865.59 C 331.510 866.03 329.150 865.64 327.300 865.63 C 323.610 865.62 318.890 866.41 315.300 865.55 C 315.040 865.48 314.980 865.05 314.710 865 L 314.300 854.16 C 314.030 854.38 313.580 854.26 313.300 854.48 C 312.060 855.44 311.210 856.98 309.950 858 C 305.440 861.62 299.940 864.76 294.300 866.11 C 268.280 872.33 238.900 856.64 234.940 829 C 232.720 813.54 238.510 798 250.300 787.78 C 261.870 777.75 279.500 774.03 294.300 777.72 C 302.310 779.71 307.890 784.94 314.300 789.34 Z  M 285.300 793.45 C 278.890 793.72 272.700 795.07 267.300 798.72 C 257.480 805.36 253.610 817.7 255.770 829 C 257.370 837.36 265.500 845.45 273.300 848.33 C 277.170 849.76 281.220 850.2 285.300 850.5 C 287.960 850.18 290.670 849.94 293.300 849.36 C 299.500 847.99 306.110 843.12 309.800 838 C 317.210 827.74 316.020 811.86 307.300 802.75 C 301.430 796.61 293.590 793.82 285.300 793.45 Z ","fill":"#022F60","cx":283.73,"cy":823.1800000000001,"i":3,"letter":"a"},{"d":"M 348.770 778.19 L 366.770 778.25 C 366.840 778.59 367.420 778.66 367.510 779 C 367.910 780.43 367.550 782.51 367.560 784 C 367.600 788 367.590 792 367.570 796 C 367.530 804 367.580 812 367.580 820 C 367.580 826.82 367.160 833.57 369.650 840 C 375.790 855.85 404.310 853.71 409.080 838 C 411.030 831.59 410.360 824.64 410.350 818 C 410.330 804.98 409.300 791.22 410.770 778.42 C 414.750 778.14 418.760 778.11 422.770 778.09 C 424.540 778.08 427.080 777.62 428.770 778.14 C 429.190 778.26 429.340 778.9 429.770 779 C 429.730 791.1 429.670 803.22 429.770 815.32 C 429.880 827.95 430.700 840.89 423.770 851.98 C 418.450 860.49 408.230 864.98 398.770 866.51 C 381.050 869.38 357.600 865.25 350.630 846 C 346.740 835.28 348.110 823.23 348.110 812 C 348.100 804.33 348.050 796.67 348.110 789 C 348.140 785.92 347.460 782 348.140 779 C 348.220 778.67 348.710 778.53 348.770 778.19 Z ","fill":"#022F60","cx":388.72,"cy":823.5,"i":4,"letter":"u"},{"d":"M 448.710 887 C 452.220 882.3 457.530 878.72 462.030 874.85 C 467.200 878.9 471.250 884.43 478.030 886.49 C 488.530 889.67 501.160 889.43 510.030 882.22 C 518.490 875.35 519.960 864.09 519.030 854.1 C 513.490 858.51 508.080 863.21 501.030 865.34 C 482.240 871 460.210 862.54 449.820 846 C 444.860 838.11 442.700 828.26 443.220 819 C 443.940 806.22 449.730 793.82 460.030 785.94 C 472.020 776.77 488.690 774.16 503.030 778.7 C 509.390 780.71 514.210 785.42 519.030 789.73 C 519.360 786.46 518.840 782.31 519.510 779 C 519.570 778.71 519.990 778.57 520.030 778.27 C 524.020 778.16 528.030 778.13 532.030 778.11 C 533.800 778.09 536.330 777.66 538.030 778.17 C 538.420 778.29 538.530 778.91 538.930 779 C 539.110 798.33 538.940 817.67 538.990 837 C 539.020 849.08 540.310 862.21 537.270 874 C 529.900 902.57 496.070 910.13 471.030 902.29 C 462.420 899.59 454.460 893.9 448.710 887 Z  M 491.030 793.46 C 485.860 793.76 480.480 794.62 476.030 797.5 C 464.730 804.83 460.050 819.24 464.530 832 C 468.440 843.12 479.960 849.05 491.030 849.59 C 500.880 849.37 509.830 845.26 515.560 837 C 519.650 831.1 520.300 822.9 519.290 816 C 517.880 806.37 509.250 797.35 500.030 794.68 C 497.080 793.82 494.070 793.6 491.030 793.46 Z","fill":"#022F60","cx":491.505,"cy":842.145,"i":5,"letter":"g"},{"d":"M 553.090 779 C 553.450 778.92 553.550 778.35 553.910 778.25 C 555.650 777.74 558.100 778.16 559.910 778.15 C 563.910 778.13 567.920 778.09 571.910 778.18 C 571.970 778.51 572.430 778.67 572.510 779 C 572.850 780.52 572.550 782.44 572.550 784 C 572.540 787.67 572.540 791.33 572.550 795 C 572.560 803.33 572.560 811.67 572.550 820 C 572.540 827.07 572.000 834.36 574.770 841 C 576.670 845.54 581.460 848.37 585.910 849.7 C 597.630 853.2 612.000 848.08 614.400 835 C 615.520 828.91 614.820 822.17 614.790 816 C 614.740 803.66 614.470 791.22 614.910 778.91 C 615.320 778.83 615.510 778.27 615.910 778.17 C 617.660 777.72 620.090 778.12 621.910 778.11 C 625.930 778.09 629.940 778.07 633.910 778.37 C 635.160 789.89 634.370 802.27 634.320 814 C 634.270 823.87 635.360 834.52 632.180 844 C 625.430 864.14 602.740 869.55 583.910 866.64 C 574.190 865.14 564.320 860.57 558.860 852 C 552.310 841.73 553.090 829.73 553.020 818 C 552.940 805.01 552.780 791.98 553.090 779 Z ","fill":"#022F60","cx":593.835,"cy":823.635,"i":6,"letter":"u"},{"d":"M 649.370 852 C 653.130 847.99 656.970 843.52 661.490 840.48 C 665.980 844.25 670.600 848.76 676.490 850.3 C 684.530 852.42 708.020 853.45 704.730 839 C 703.310 832.79 694.730 831.13 689.490 830.28 C 685.810 829.69 682.140 828.59 678.490 827.77 C 668.210 825.46 655.490 820.84 653.150 809 C 647.360 779.6 682.970 772.21 704.490 778.83 C 711.270 780.91 717.330 784.68 721.990 790 C 719.120 794.11 715.020 797.68 711.490 801.38 C 711.200 801.23 710.790 801.48 710.490 801.34 C 708.360 800.37 706.470 797.82 704.490 796.49 C 701.390 794.41 697.150 793.05 693.490 792.48 C 686.800 791.45 672.540 791.56 671.890 801 C 671.730 803.3 672.300 805.23 673.780 807 C 678.020 812.09 687.450 812.56 693.490 813.72 C 701.860 815.33 710.920 817.71 717.490 823.43 C 723.970 829.08 725.520 838.95 723.510 847 C 718.970 865.23 695.230 869.13 679.490 866.93 C 668.890 865.45 655.320 861.79 649.370 852 Z ","fill":"#022F60","cx":686.44,"cy":820.6700000000001,"i":7,"letter":"s"},{"d":"M 753.200 794.84 C 748.290 794.15 743.010 794.47 738.060 794 C 737.610 788.78 737.520 783.34 738.200 778.25 C 741.520 778.14 744.870 778.13 748.200 778.02 C 749.430 777.98 751.040 778.24 752.200 777.92 C 752.610 777.81 752.790 777.23 753.200 777.14 L 753.380 753 C 753.740 752.93 753.850 752.37 754.200 752.27 C 755.950 751.78 758.390 752.21 760.200 752.23 C 764.250 752.25 768.290 752.24 772.200 752.69 C 772.680 758.02 772.510 763.57 772.470 769 C 772.460 771.46 771.980 774.61 772.570 777 C 772.650 777.34 773.140 777.51 773.200 777.85 L 795.200 778.29 C 795.790 783.35 795.760 788.81 795.290 794 L 773.200 794.36 C 773.150 794.66 772.650 794.71 772.570 795 C 771.910 797.64 772.520 801.27 772.510 804 C 772.490 810.33 772.530 816.67 772.530 823 C 772.530 826.67 772.490 830.33 772.480 834 C 772.460 838.74 772.540 844.62 776.490 848 C 781.490 852.28 789.370 850.38 795.200 849.3 C 795.880 854.35 796.600 859.8 796.380 865 C 782.600 868.6 762.550 868.4 755.900 853 C 752.900 846.07 753.370 838.39 753.350 831 C 753.310 819 753.920 806.75 753.200 794.84 Z ","fill":"#022F60","cx":767.06,"cy":810.19,"i":8,"letter":"t"},{"d":"M 854.600 775 C 880.600 775 901.600 795 901.600 822 C 901.600 849 881.600 869 854.600 869 C 828.600 869 808.600 849 808.600 822 C 808.600 795 828.600 775 854.600 775 Z M 854.600 792 C 838.600 792 827.600 805 827.600 822 C 827.600 839 838.600 852 854.600 852 C 870.600 852 882.600 839 882.600 822 C 882.600 805 870.600 792 854.600 792 Z","fill":"#022F60","cx":855.0999999999999,"cy":822,"i":9,"letter":"o"},{"d":"M 913.600 778 L 932.600 778 L 932.600 789 C 939.600 780 950.600 775 963.600 775 C 989.600 775 1008.600 795 1008.600 822 C 1008.600 849 989.600 869 963.600 869 C 950.600 869 939.600 864 932.600 855 L 932.600 905 L 913.600 905 Z M 960.600 792 C 943.600 792 932.600 805 932.600 822 C 932.600 839 943.600 852 960.600 852 C 977.600 852 989.600 839 989.600 822 C 989.600 805 977.600 792 960.600 792 Z","fill":"#022F60","cx":961.0999999999999,"cy":840,"i":10,"letter":"p"},{"d":"M 1020.600 741 L 1039.600 741 L 1039.600 790 C 1047.600 780 1058.600 775 1070.600 775 C 1092.600 775 1104.600 790 1104.600 814 L 1104.600 865 L 1085.600 865 L 1085.600 818 C 1085.600 802 1078.600 793 1064.600 793 C 1049.600 793 1039.600 804 1039.600 819 L 1039.600 865 L 1020.600 865 Z","fill":"#022F60","cx":1062.6,"cy":803,"i":11,"letter":"h"},{"d":"M 1118.600 778 L 1137.600 778 L 1137.600 865 L 1118.600 865 Z M 1128.100 741 C 1134.600 741 1139.600 746 1139.600 752.5 C 1139.600 759 1134.600 764 1128.100 764 C 1121.600 764 1116.600 759 1116.600 752.5 C 1116.600 746 1121.600 741 1128.100 741 Z","fill":"#022F60","cx":1128.1,"cy":803,"i":12,"letter":"i"},{"d":"M 1151.600 741 L 1170.600 741 L 1170.600 865 L 1151.600 865 Z","fill":"#022F60","cx":1161.1,"cy":803,"i":13,"letter":"l"},{"d":"M 1275.550 826.72 L 1206.550 827.22 C 1206.550 827.53 1206.090 827.7 1206.080 828 C 1205.950 830.8 1207.490 834.6 1208.800 837 C 1215.170 848.68 1228.920 853.66 1241.550 850.09 C 1248.360 848.17 1252.390 843.81 1257.550 839.5 C 1262.340 842.56 1267.200 845.93 1271.140 850 C 1257.070 869.95 1223.660 873.04 1204.430 859 C 1188.340 847.25 1182.600 824.5 1189.180 806 C 1192.080 797.84 1197.460 790.03 1204.550 784.9 C 1217.010 775.88 1235.310 773.78 1249.550 779.68 C 1268.110 787.38 1277.750 807.44 1275.550 826.72 Z  M 1255.620 813 C 1254.430 800.24 1242.400 791.22 1229.550 792.52 C 1218.070 793.68 1208.610 801.65 1206.540 813 C 1214.250 814.24 1222.650 813.4 1230.550 813.39 C 1238.870 813.38 1247.420 813.99 1255.620 813 Z ","fill":"#022F60","cx":1230.175,"cy":823.41,"i":14,"letter":"e"},{"d":"M 1307.330 865.71 C 1305.670 865.62 1303.960 865.71 1302.330 865.31 C 1294.160 863.33 1289.750 853.74 1292.050 846 C 1294.030 839.36 1300.070 836.34 1306.330 835.33 C 1309.660 835.57 1312.370 836.04 1315.330 837.7 C 1321.170 840.98 1323.280 848.84 1321.840 855 C 1320.210 861.96 1313.740 865.01 1307.330 865.71 Z","fill":"#0BA6CB","cx":1306.5149999999999,"cy":850.52,"i":15,"letter":"."}];
const TAU=Math.PI*2,cx=778,cy=505,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,sm=v=>{v=clamp(v);return v*v*v*(v*(v*6-15)+10)};
function orbit(i,p,intensity){const o=data[i],isLetter=i>=3,idx=i-3,q=isLetter?idx/13:i/3;const u=clamp((p-.08)/.85);const reversal=1.2*Math.sin(TAU*u*1.1),theta=q*TAU+u*TAU*2.3+reversal+(isLetter?0:.65*i);const band=isLetter?idx%3:i%3;const phi=[-.43,.69,-.93][band]+.45*Math.sin(u*TAU+band*1.6);const R=(isLetter?515:245)*(1+.13*Math.sin(3*theta+i*.71))*intensity;const a=theta+(isLetter?0:1.2);let X=R*Math.cos(a),Y=R*.60*Math.sin(a),Z=R*.56*Math.sin(a*1.42+band);const yy=Y*Math.cos(phi)-Z*Math.sin(phi),zz=Y*Math.sin(phi)+Z*Math.cos(phi);Y=yy;Z=zz;const twist=.55*Math.sin(TAU*u+band);const xx=X*Math.cos(twist)-Y*Math.sin(twist);Y=X*Math.sin(twist)+Y*Math.cos(twist);X=xx;const camera=1450,scale=clamp(camera/(camera-Z),.7,1.55);return {x:cx+X*scale,y:cy+Y*scale,z:Z,scale,theta,phi}}

// Project the approved 3D orbit into the brand's horizontal stage.
// Preserve the actual glyph size instead of collapsing it into thin lines.
const ORBIT_DURATION=3.8;
const FINAL_SHOW_PHASE=1;
const FINAL_HOLD_MS=3000;
const OUTRO_RATE=1.65;
// Finish all orbital motion and reassemble before the three-second hold.
// The final assembled vector artwork crossfades into the unchanged live brand.
export function advanceOrbitPlayback(state,dt,now){
 const next={...state};
 if(next.stage==='playing'){
  next.amount=Math.min(1,next.amount+dt*3.6);
  next.phase=Math.min(FINAL_SHOW_PHASE,next.phase+dt/ORBIT_DURATION);
  if(next.phase>=FINAL_SHOW_PHASE){next.stage='hold';next.holdAt=now;next.amount=1;}
 }else if(next.stage==='hold'){
  if(now-next.holdAt>=FINAL_HOLD_MS)next.stage='outro';
 }else if(next.stage==='outro'){
  next.amount=Math.max(0,next.amount-dt*OUTRO_RATE);
  if(next.amount===0)next.stage='idle';
 }
 return next;
}
export function orbitVisual(state){
 const p=state.phase;
 const e=sm(state.amount)*sm((p-.035)/.16)*(1-sm((p-.78)/.20));
 // Alpha is independent of orbital displacement: a fully assembled logo
 // must remain opaque for the entire hold, not vanish when e reaches zero.
 const alpha=sm((p-.035)/.16)*sm(state.amount);
 return {p,e,alpha};
}
export function projectOrbit(i,p,e,m){
 const o=data[i],letter=i>=3,r=orbit(i,p,.92),homeScale=letter?m.textScale:m.iconScale;
 const hx=letter?m.tx+(o.cx-778)*homeScale:m.ix+(o.cx-780)*homeScale;
 const hy=letter?m.ty+(o.cy-823)*homeScale:m.iy+(o.cy-443)*homeScale;
 const s=mix(homeScale,letter?Math.min(.145,m.textScale*1.16)*r.scale:Math.min(.055,m.iconScale*.75)*r.scale,e);
 const x=mix(hx,clamp(m.center+(r.x-cx)*m.ox,9,m.width-9),e);
 const y=mix(hy,clamp(m.height/2+(r.y-cy)*m.oy,8,m.height-8),e);
 return {x,y,sx:s*mix(1,.68+.32*Math.abs(Math.cos(r.theta*.91+i)),e),sy:s*mix(1,.82+.18*Math.abs(Math.sin(r.theta*.72+i)),e),angle:e*(Math.sin(r.theta)*.82+Math.sin(r.theta*2)*.22),z:r.z};
}
export default function HeaderImpossibleOrbit({navRef}){
 const ref=useRef(null);
 useEffect(()=>{
  const canvas=ref.current,brand=canvas?.parentElement,nav=navRef.current;
  const img=brand?.querySelector('img'),word=brand?.querySelector('span');
  if(!canvas||!brand||!nav||!img||!word||typeof Path2D==='undefined')return;
  const ctx=canvas.getContext('2d',{alpha:true,willReadFrequently:true});
  if(!ctx)return;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const paths=data.map(o=>new Path2D(o.d));
  let frame=0,last=0,hover=false,geometry=null,verified=false;
  let playback={stage:'idle',phase:0,amount:0,holdAt:0};
  const permitted=()=>!reduce.matches&&document.documentElement.dataset.motionEnabled!=='false'&&!document.hidden;
  const measure=()=>{
   const b=brand.getBoundingClientRect(),a=img.getBoundingClientRect(),t=word.getBoundingClientRect();
   const width=brand.clientWidth,height=brand.clientHeight;
   if(width<50||height<20||!a.width||!t.width)return null;
   const dpr=Math.min(2,window.devicePixelRatio||1);
   canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
   const left=Math.max(3,a.left-b.left),right=Math.min(width-3,t.right-b.left);
   return {width,height,dpr,ix:a.left+a.width/2-b.left,iy:a.top+a.height/2-b.top,tx:t.left+t.width/2-b.left,ty:t.top+t.height/2-b.top,iconScale:Math.min(a.width/720,a.height/610),textScale:Math.min(t.width/1096,t.height/150),center:(left+right)/2,ox:Math.max(1,right-left-24)/1380,oy:Math.max(1,height-18)/1000};
  };
  const restore=()=>{brand.removeAttribute('data-av-orbit-active');brand.style.removeProperty('--av-orbit-blend');canvas.style.visibility='hidden';};
  const reset=()=>{cancelAnimationFrame(frame);frame=0;last=0;playback={stage:'idle',phase:0,amount:0,holdAt:0};verified=false;restore();if(geometry)ctx.clearRect(0,0,geometry.width,geometry.height);};
  const render=()=>{
   const m=geometry;if(!m)return;
   const {p,e,alpha}=orbitVisual(playback);
   ctx.clearRect(0,0,m.width,m.height);
   if(alpha<.005){restore();return;}
   // Draw every logo fragment and letter before any trail; verify actual pixels.
   const ordered=data.map((o,i)=>({o,i,...projectOrbit(i,p,e,m)})).sort((a,b)=>e<.00001?a.i-b.i:a.z-b.z);
   for(const v of ordered){
    ctx.save();ctx.globalAlpha=alpha;ctx.translate(v.x,v.y);ctx.rotate(v.angle);ctx.scale(v.sx,v.sy);ctx.translate(-v.o.cx,-v.o.cy);
    ctx.fillStyle=v.o.fill;ctx.fill(paths[v.i],'evenodd');
    ctx.restore();
   }
   if(!verified&&alpha>.65){
    try{const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;let n=0;
     for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]>100&&pixels[i]<100&&pixels[i+2]>35)n++;
     verified=n>=35;
    }catch{verified=false;}
   }
   // Fail open: never hide the actual brand unless the vector drawing exists.
   if(!verified){restore();return;}
   ctx.save();ctx.globalCompositeOperation='destination-over';ctx.globalAlpha=e*.46;
   for(let j=0;j<3;j++){
    ctx.beginPath();ctx.strokeStyle=j===1?'#a384ce':'#159fcb';ctx.lineWidth=.8;
    for(let k=0;k<=28;k++){const r=orbit(3+j,p-.15+k*.30/28+j*.07,.92);const x=m.center+(r.x-cx)*m.ox*e,y=m.height/2+(r.y-cy)*m.oy*e;k?ctx.lineTo(x,y):ctx.moveTo(x,y);}
    ctx.stroke();
   }
   ctx.restore();
   canvas.style.visibility='visible';brand.setAttribute('data-av-orbit-active','true');
   brand.style.setProperty('--av-orbit-blend',String(alpha));
  };
  const tick=now=>{
   frame=0;if(!permitted()){reset();return;}
   const dt=last?Math.min(.05,(now-last)/1000):0;last=now;
   const previous=playback.stage;
   playback=advanceOrbitPlayback(playback,dt,now);
   if(playback.stage==='idle'){reset();return;}
   // During the 3-second hold the artwork is still; no redundant canvas work.
   if(previous!=='hold'||playback.stage!=='hold'||!verified){
    try{render();}catch{hover=false;reset();return;}
   }
   frame=requestAnimationFrame(tick);
  };
  const enter=ev=>{
   if(ev.pointerType==='touch'||!permitted()||hover)return;
   hover=true;
   if(playback.stage!=='idle')return;
   geometry=measure();if(!geometry){hover=false;return;}
   playback={stage:'playing',phase:0,amount:0,holdAt:0};
   verified=false;last=0;
   if(!frame)frame=requestAnimationFrame(tick);
  };
  const leave=()=>{
   hover=false;
   // Leaving early cancels gracefully. Once the final pose is reached,
   // let the complete 3-second viewing interval finish even after leaving.
   if(playback.stage==='playing')playback={...playback,stage:'outro'};
  };
  const stop=()=>{hover=false;reset();};
  const update=()=>{if(frame){geometry=measure();verified=false;if(!geometry){stop();return;}try{render();}catch{stop();}}};
  brand.addEventListener('pointerenter',enter);brand.addEventListener('pointerleave',leave);brand.addEventListener('pointercancel',leave);brand.addEventListener('click',stop);
  window.addEventListener('blur',stop);window.addEventListener('resize',update);document.addEventListener('visibilitychange',stop);reduce.addEventListener?.('change',stop);
  const mo=new MutationObserver(()=>{if(!permitted())stop();});mo.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion-enabled']});
  const ro=typeof ResizeObserver==='function'?new ResizeObserver(update):null;ro?.observe(brand);reset();
  return()=>{stop();mo.disconnect();ro?.disconnect();brand.removeEventListener('pointerenter',enter);brand.removeEventListener('pointerleave',leave);brand.removeEventListener('pointercancel',leave);brand.removeEventListener('click',stop);window.removeEventListener('blur',stop);window.removeEventListener('resize',update);document.removeEventListener('visibilitychange',stop);reduce.removeEventListener?.('change',stop);};
 },[navRef]);
 return <canvas ref={ref} className="av-header-impossible-orbit" aria-hidden="true"/>;
}
